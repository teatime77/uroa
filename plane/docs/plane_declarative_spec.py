"""平面作図の宣言的仕様。実行用の実装ではない。

対象・対応・未解決事項は plane_declarative_spec.md を参照する。
型注釈の input は利用者指定、state は保存値、owned は唯一の所有辺、
value は値としての包含。注釈なしの ReferenceType は非所有の弱参照。
@property は呼出時の計算、@at は指定境界でだけ要求する事後条件、
@contract は共通機能の外部契約。後二者の実装は作らない。
宣言の bool は命題であり、イベントハンドラや再計算エンジンではない。
"""

from __future__ import annotations

from dataclasses import dataclass, field
from math import atan2, cos, isfinite, pi, sin, sqrt
from typing import Annotated, Literal
from weakref import ReferenceType as Ref


# 複素数は座標の値表現だけに使用する。実部がx、虚部がy。
Vec2 = complex
FOREGROUND = "white"
BACKGROUND = "#003000"
LineKind = Literal[0, 1, 2, 3]  # 直線、正半直線、逆半直線、線分。
Mode = Literal["none", "depend", "depend1", "depend2", "target", "target1", "target2"]
Scalar = str | float | int | bool | None


def dot(a: Vec2, b: Vec2) -> float:
    return (a.conjugate() * b).real


def unit(v: Vec2) -> Vec2:
    return 0j if abs(v) == 0 else v / abs(v)


def theta(v: Vec2) -> float:
    return atan2(v.imag, v.real)


def polar(radius: float, angle: float) -> Vec2:
    return radius * complex(cos(angle), sin(angle))


def projected(p: Vec2, anchor: Vec2, direction: Vec2) -> Vec2:
    """実際の射影式。directionの単位化を勝手に追加しない。"""
    return anchor + direction * dot(direction, p - anchor)


def radial(p: Vec2, center: Vec2, radius: float) -> Vec2:
    return center + polar(radius, theta(p - center))


def geometric_equal_length(a: LengthSymbol, b: LengthSymbol) -> bool:
    """数学的等長。登録済み等長とは別の述語。"""
    return a.length == b.length


def geometric_parallel(a: Line, b: Line) -> bool:
    return a.direction != 0j and b.direction != 0j and (a.direction.conjugate() * b.direction).imag == 0


def geometric_perpendicular(a: Line, b: Line) -> bool:
    return a.direction != 0j and b.direction != 0j and dot(a.direction, b.direction) == 0


@dataclass(eq=False)
class Entity:
    id: Annotated[str, "state"]
    order: Annotated[int | None, "state"] = None
    visible: Annotated[bool, "input"] = True
    mute: Annotated[bool, "input"] = False
    interval: Annotated[float, "input"] = 1.0
    mode: Annotated[Mode, "state"] = "none"
    is_over: Annotated[bool, "state"] = False


@dataclass(eq=False)
class Shape(Entity):
    name: Annotated[str, "input"] = ""
    color: Annotated[str, "input"] = FOREGROUND
    line_width: Annotated[float, "input"] = 3.0
    caption: Ref[TextBlock] | None = None
    constraints: tuple[Ref[Constraint], ...] = ()


@dataclass(eq=False)
class Point(Shape):
    # 定義点でも実体の座標は保存値。常時の導出値へ置き換えない。
    position: Annotated[Vec2, "input-or-state"]
    bound: Ref[Line | CircleArc] | None = None
    drag_start: Annotated[Vec2 | None, "state"] = None

    @at("relations-registered")
    def registered_bound(self, relations: Relations) -> bool:
        return (self.bound is None
                or (isinstance(self.bound(), Line) and relations.on_line(self, self.bound()))
                or (isinstance(self.bound(), CircleArc) and relations.on_circle(self, self.bound())))


@dataclass(eq=False)
class Midpoint(Point):
    a: Ref[Point]
    b: Ref[Point]

    @property
    def defined_position(self) -> Vec2:
        return (self.a().position + self.b().position) / 2

    @at("created", "recalculated")
    def equation(self) -> bool:
        return self.position == self.defined_position


@dataclass(eq=False)
class Line(Shape):
    a: Ref[Point]
    kind: Annotated[LineKind, "input"] = 0
    direction: Annotated[Vec2, "state"]

    @at("relations-registered")
    def registered_anchor(self, relations: Relations) -> bool:
        return relations.on_line(self.a(), self)


@dataclass(eq=False)
class LineByPoints(Line):
    b: Ref[Point]
    kind: Annotated[LineKind, "input"] = 3

    @at("created", "recalculated")
    def equation(self) -> bool:
        return self.direction == unit(self.b().position - self.a().position)

    @at("relations-registered")
    def registered_endpoints(self, relations: Relations) -> bool:
        return relations.on_line(self.a(), self) and relations.on_line(self.b(), self)


@dataclass(eq=False)
class ParallelLine(Line):
    base: Ref[Line]

    @at("created", "recalculated")
    def equation(self) -> bool:
        return self.direction == self.base().direction


@dataclass(eq=False)
class PerpendicularLine(Line):
    base: Ref[Line]

    @at("created", "recalculated")
    def equation(self) -> bool:
        return self.direction == unit(1j * self.base().direction)


@dataclass(eq=False)
class FootOfPerpendicular(PerpendicularLine):
    foot: Ref[Point]
    kind: Annotated[LineKind, "state"] = 3

    @at("created", "recalculated")
    def foot_equation(self) -> bool:
        return self.foot().position == projected(
            self.a().position, self.base().a().position, self.base().direction
        )


@dataclass(eq=False)
class LineIntersection(Point):
    line_a: Ref[Line]
    line_b: Ref[Line]

    @at("created", "recalculated")
    def equation(self) -> bool:
        return self.position == line_intersection(self.line_a(), self.line_b())

    @at("relations-registered")
    def registered_lines(self, relations: Relations) -> bool:
        return relations.on_line(self, self.line_a()) and relations.on_line(self, self.line_b())


@dataclass(eq=False)
class CircleArc(Shape):
    center: Ref[Point]

    @property
    def radius(self) -> float:
        """具体的な円・円弧が下記の式で定義する。"""
        ...

    @at("relations-registered")
    def registered_center(self, relations: Relations) -> bool:
        return any(p() is self.center() and c() is self for p, c in relations.centers)


@dataclass(eq=False)
class CircleByPoint(CircleArc):
    point: Ref[Point]

    @property
    def radius(self) -> float:
        return abs(self.point().position - self.center().position)

    @at("relations-registered")
    def registered_circumference_point(self, relations: Relations) -> bool:
        return relations.on_circle(self.point(), self)


@dataclass(eq=False)
class CircleByRadius(CircleArc):
    source: Ref[LengthSymbol]

    @property
    def radius(self) -> float:
        return self.source().length


@dataclass(eq=False)
class ArcByPoint(CircleByPoint):
    # pointは始点、endは終点。生成直後の終点補正は保証しない。
    end: Ref[Point]

    @property
    def angles(self) -> tuple[float, float]:
        return (theta(self.point().position - self.center().position),
                theta(self.end().position - self.center().position))

    @at("recalculated")
    def equation(self, candidate: Vec2) -> bool:
        return self.end().position == radial(candidate, self.center().position, self.radius)

    @at("relations-registered")
    def registered_end(self, relations: Relations) -> bool:
        return relations.on_circle(self.end(), self)


@dataclass(eq=False)
class ArcByRadius(CircleArc):
    source: Ref[LengthSymbol | CircleArc]
    start: Annotated[float, "input-or-state"]
    end: Annotated[float, "input-or-state"]
    point_a: Ref[Point]
    point_b: Ref[Point]

    @property
    def radius(self) -> float:
        return self.source().length if isinstance(self.source(), LengthSymbol) else self.source().radius

    @at("created", "recalculated")
    def equation(self) -> bool:
        return (self.point_a().position == self.center().position + polar(self.radius, self.start)
                and self.point_b().position == self.center().position + polar(self.radius, self.end))

    @at("created")
    def initial_endpoints(self) -> bool:
        return not self.point_a().visible and not self.point_b().visible

    @at("relations-registered")
    def registered_endpoints(self, relations: Relations) -> bool:
        return relations.on_circle(self.point_a(), self) and relations.on_circle(self.point_b(), self)

    @at("point-adjusted")
    def adjustment(self, point: Point, candidate: Vec2) -> bool:
        return (point.position == radial(candidate, self.center().position, self.radius)
                and (self.start if point is self.point_a() else self.end)
                == theta(candidate - self.center().position))


@dataclass(eq=False)
class Ellipse(Shape):
    center: Ref[Point]
    x_point: Ref[Point]
    radius_y: Annotated[float, "state"]

    @property
    def radius_x(self) -> float:
        return abs(self.x_point().position - self.center().position)

    @property
    def rotation(self) -> float:
        return -theta(self.x_point().position - self.center().position)

    @at("created")
    def second_radius(self, third_position: Vec2) -> bool:
        # 元ソースの絶対座標の使用を保持する。
        return self.radius_y == abs(third_position - projected(
            third_position, self.center().position, self.x_point().position
        ))


@dataclass(eq=False)
class PairIntersection(Shape):
    left: Ref[Line | CircleArc]
    right: Ref[CircleArc]
    point_a: Ref[Point]
    point_b: Ref[Point]

    @at("created", "recalculated")
    def equation(self) -> bool:
        return (self.point_a().position, self.point_b().position) == support_intersections(
            self.left(), self.right()
        )


@dataclass(eq=False)
class PointTangents(Shape):
    circle: Ref[CircleArc]
    point: Ref[Point]
    tangent_points: tuple[Ref[Point], Ref[Point]]
    lines: tuple[Ref[LineByPoints], Ref[LineByPoints]]

    @at("created", "recalculated")
    def equation(self) -> bool:
        return tuple(p().position for p in self.tangent_points) == tangent_positions(
            self.circle().center().position, self.circle().radius, self.point().position
        ) and all(self.lines[i]().a() is self.point()
                  and self.lines[i]().b().position == self.tangent_points[i]().position
                  for i in range(2))


@dataclass(eq=False)
class CircleTangents(Shape):
    small: Ref[CircleArc]
    large: Ref[CircleArc]
    similarity_center: Ref[Point]
    lines: tuple[Ref[LineByPoints], Ref[LineByPoints]]

    @at("created")
    def initial_order(self) -> bool:
        return self.small().radius <= self.large().radius

    # 半径の大小順は生成時だけ決まり、以後の変化で並べ直されない。
    @at("recalculated-on-external-tangent-branch")
    def equation(self) -> bool:
        return external_tangent_equations(self)


@dataclass(eq=False)
class Polygon(Shape):
    points: tuple[Ref[Point], ...]
    lines: tuple[Ref[Line], ...]

    @at("relations-registered")
    def sides_exist(self, relations: Relations) -> bool:
        return all(relations.on_line(self.points[i](), self.lines[i]())
                   and relations.on_line(self.points[(i + 1) % len(self.points)](), self.lines[i]())
                   for i in range(len(self.points)))


class Triangle(Polygon):
    pass


class Quadrilateral(Polygon):
    pass


@dataclass(eq=False)
class Angle(Shape):
    line_a: Ref[Line]
    line_b: Ref[Line]
    direction_a: Annotated[int, "state"]
    direction_b: Annotated[int, "state"]
    intersection: Ref[Point]
    mark: Annotated[int, "input"] = 1
    initial_a: Annotated[Vec2, "state"]
    initial_b: Annotated[Vec2, "state"]
    outer: Annotated[bool, "state"] = False

    @property
    def rays(self) -> tuple[Vec2, Vec2]:
        return (self.direction_a * self.line_a().direction,
                self.direction_b * self.line_b().direction)

    @property
    def angles(self) -> tuple[float, float]:
        return tuple(theta(v) for v in self.rays)

    @at("created")
    def initial_directions(self) -> bool:
        return (self.initial_a, self.initial_b) == self.rays


@dataclass(eq=False)
class AngleBisector(Line):
    line_a: Ref[Line]
    line_b: Ref[Line]
    direction_a: Annotated[int, "state"]
    direction_b: Annotated[int, "state"]

    @at("created", "recalculated")
    def equation(self) -> bool:
        return self.direction == (self.direction_a * self.line_a().direction
                                  + self.direction_b * self.line_b().direction) / 2


@dataclass(eq=False)
class LengthSymbol(Shape):
    a: Ref[Point]
    b: Ref[Point]
    kind: Annotated[int, "input"] = 0
    line: Ref[Line] | None = None
    circle: Ref[CircleArc] | None = None

    @property
    def length(self) -> float:
        return abs(self.b().position - self.a().position)

    @property
    def center(self) -> Vec2:
        return (self.a().position + self.b().position) / 2


@dataclass(eq=False)
class DimensionLine(Shape):
    a: Ref[Point]
    b: Ref[Point]
    shift: Annotated[float, "state"] = 0.0
    text: Annotated[str, "input"] = ""

    @at("created-by-dimension-tool")
    def initial_caption(self) -> bool:
        return (self.caption is not None and self.caption().is_tex
                and self.caption().text == r"\int \frac{1}{2}")

    @property
    def shifted_center(self) -> Vec2:
        return (self.a().position + self.b().position) / 2 + self.shift * unit(
            1j * (self.b().position - self.a().position)
        )


@dataclass(eq=False)
class MathTerm:
    """式ノードの共有・親参照も弱参照。所有はSessionの一箇所だけ。"""
    id: Annotated[int, "state"]
    kind: Literal["ref", "number", "application", "string", "other"]
    spelling: Annotated[str, "state"] = ""
    coefficient: Annotated[tuple[int, int], "value"] = (1, 1)
    function: Ref[MathTerm] | None = None
    arguments: tuple[Ref[MathTerm], ...] = ()
    parent: Ref[MathTerm] | None = None
    color: Annotated[str | None, "state"] = None


@dataclass(eq=False)
class TextBlock(Entity):
    parent: Ref[Entity] | None = None
    text: Annotated[str, "input"] = "Text"
    is_tex: Annotated[bool, "input"] = False
    offset: Annotated[Vec2, "input-or-state"] = 0j
    display: Annotated[Literal["shown", "hidden", "gray"], "state"] = "shown"

    @property
    def displayed_text(self) -> str:
        return (self.parent().name if self.text == "" and self.parent is not None
                and isinstance(self.parent(), Shape) else self.text)


@dataclass(eq=False)
class Statement(Shape):
    reason: Annotated[int, "state"] = 0
    selected: tuple[Ref[Entity], ...] = ()
    auxiliary: tuple[Ref[Entity], ...] = ()
    math_text: Annotated[str, "input"] = ""


@dataclass(eq=False)
class Equation(Entity):
    category: Literal["assumption", "transform"]
    root: Ref[MathTerm]
    text_block: Ref[TextBlock]
    reason: Annotated[int, "state"] = 0
    selected_terms: tuple[Ref[MathTerm], ...] = ()
    auxiliary: tuple[Ref[Entity], ...] = ()


@dataclass(eq=False)
class ShapeEquation(Statement):
    root: Ref[MathTerm]
    text_block: Ref[TextBlock]
    # 元のShapeEquationの構成要素列挙はtext_blockを含めない。G5参照。


@dataclass(eq=False)
class Constraint(Statement):
    pass


@dataclass(eq=False)
class LengthConstraint(Constraint):
    first: Ref[LengthSymbol]
    second: Ref[LengthSymbol]
    target: Ref[Point]

    @at("created")
    def target_choice(self) -> bool:
        return self.target() is latest_point((self.first().a(), self.first().b(),
                                              self.second().a(), self.second().b()))

    @at("constraint-applied")
    def equation(self, before: Snapshot) -> bool:
        return (self.target().position == length_adjustment(self, before))


@dataclass(eq=False)
class LineConstraint(Constraint):
    base: Ref[Line]
    adjusted: Ref[LineByPoints]
    perpendicular: Annotated[bool, "state"] = False

    @at("created")
    def order_condition(self) -> bool:
        return self.base().order < self.adjusted().order

    @at("constraint-applied")
    def equation(self, before: Snapshot) -> bool:
        return self.adjusted().b().position == line_adjustment(self, before)


@dataclass(eq=False)
class AngleConstraint(Constraint):
    a: Ref[Angle]
    b: Ref[Angle]
    root: Ref[MathTerm] | None = None
    text_block: Ref[TextBlock] | None = None
    # 座標の等式はない。登録と表示に関する契約だけを持つ。


@dataclass
class PropertyChange:
    target: Ref[Entity]
    attribute: str
    old: Annotated[Scalar | Vec2, "value"]
    new: Annotated[Scalar | Vec2, "value"]


@dataclass(eq=False)
class Motion(Entity):
    changes: Annotated[list[PropertyChange], "owned"] = field(default_factory=list)

    @at("animation-assignment-before-update")
    def positions(self, rate: float) -> bool:
        # 同一座標への複数変更の競合はG4。常時全件同時成立とはしない。
        return all(c.target().position == (1 - rate) * c.old + rate * c.new
                   for c in last_position_changes(self.changes))


@dataclass
class Relations:
    on_lines: tuple[tuple[Ref[Point], Ref[Line]], ...] = ()
    on_circles: tuple[tuple[Ref[Point], Ref[CircleArc]], ...] = ()
    centers: tuple[tuple[Ref[Point], Ref[CircleArc]], ...] = ()
    equal_lengths: tuple[tuple[Ref[LengthSymbol], ...], ...] = ()
    equal_radii: tuple[tuple[Ref[CircleArc], ...], ...] = ()
    line_groups: tuple[tuple[tuple[Ref[Line], ...], tuple[Ref[Line], ...]], ...] = ()
    angle_groups: tuple[tuple[tuple[Ref[Angle], ...], tuple[Ref[Angle], ...]], ...] = ()
    right_angles: tuple[Ref[Angle], ...] = ()
    congruent: tuple[tuple[Ref[Triangle], ...], ...] = ()
    similar: tuple[tuple[Ref[Triangle], ...], ...] = ()
    classifications: tuple[Ref[Statement], ...] = ()
    isosceles: tuple[Ref[Triangle], ...] = ()

    def on_line(self, point: Point, line: Line) -> bool:
        return any(p() is point and l() is line for p, l in self.on_lines)

    def on_circle(self, point: Point, circle: CircleArc) -> bool:
        return any(p() is point and c() is circle for p, c in self.on_circles)

    def same_length(self, a: LengthSymbol, b: LengthSymbol) -> bool:
        return a is b or any(a in tuple(x() for x in g) and b in tuple(x() for x in g)
                             for g in self.equal_lengths)

    def same_radius(self, a: CircleArc, b: CircleArc) -> bool:
        return a is b or (first_group(self.equal_radii, a) is not None
                          and first_group(self.equal_radii, a) is first_group(self.equal_radii, b))

    def parallel(self, a: Line, b: Line) -> bool:
        return b in tuple(x() for x in (first_group(
            tuple(side for pair in self.line_groups for side in pair), a
        ) or ()))

    def perpendicular(self, a: Line, b: Line) -> bool:
        return b in next((tuple(x() for x in pair[1 - i])
                          for pair in self.line_groups for i in (0, 1)
                          if a in tuple(x() for x in pair[i])), ())

    # 非正規化グループが重なる場合は先頭探索の意味が必要になる（G3）。
    def same_angle(self, a: Angle, b: Angle) -> bool:
        return (a.mark == 0 and b.mark == 0) or first_angle_group_contains(self, a, b)


@dataclass(frozen=True)
class Operation:
    op: Literal["tool", "click", "enum", "text", "property", "term", "finish"]
    # 実際のJSONではopごとの項目だけが存在する。未使用欄をnullで保存しない。
    name: str | None = None
    position: Vec2 | None = None
    shape_id: str | None = None
    value: str | int | float | None = None
    text: str | None = None
    target_id: str | None = None
    text_block_id: str | None = None
    indexes: tuple[int, ...] = ()


@dataclass
class UndoGroup:
    operations: Annotated[tuple[Operation, ...], "value"]
    shapes: tuple[Ref[Entity], ...]
    relation_log: Annotated[tuple[object, ...], "value"]


@dataclass
class View:
    width: Annotated[float, "input"] = 960.0
    height: Annotated[float, "input"] = 480.0
    minimum: Annotated[Vec2, "state"]
    maximum: Annotated[Vec2, "state"]
    axis: Annotated[bool, "input"] = False
    grid: Annotated[bool, "input"] = False
    snap: Annotated[bool, "input"] = False
    sub_span: Annotated[Vec2 | None, "state"] = None
    edit: Annotated[bool, "input"] = False
    play_mode: Annotated[Literal["stop", "normal", "fastForward"], "state"] = "stop"

    @at("created")
    def initial_range(self) -> bool:
        return (self.minimum == complex(-0.75 * self.width / 100, -self.height / 200)
                and self.maximum == complex(0.25 * self.width / 100, self.height / 200))

    def pixel(self, p: Vec2) -> Vec2:
        return complex(self.width * (p.real - self.minimum.real) / (self.maximum.real - self.minimum.real),
                       self.height * (self.maximum.imag - p.imag) / (self.maximum.imag - self.minimum.imag))


@dataclass
class Document:
    history: tuple[Ref[Entity], ...] = ()
    operations: Annotated[tuple[Operation, ...], "value"] = ()
    undo: Annotated[list[UndoGroup], "owned"] = field(default_factory=list)
    relations: Annotated[Relations, "owned"] = field(default_factory=Relations)
    view: Annotated[View, "owned"] = field(default_factory=View)
    current_tool: Annotated[str, "state"] = "SelectionTool"
    pending: tuple[Ref[Entity], ...] = ()
    replay_index: Annotated[int, "state"] = 0
    replay_start: Annotated[int | None, "state"] = None


@dataclass
class Session:
    """所有の候補。寿命の一致は未証明（G1）。historyや親図形は所有しない。"""
    document: Annotated[Document, "owned"]
    entities: Annotated[list[Entity], "owned"] = field(default_factory=list)
    terms: Annotated[list[MathTerm], "owned"] = field(default_factory=list)

    @at("always")
    def ownership(self) -> bool:
        return (len({id(e) for e in self.entities}) == len(self.entities)
                and len({id(t) for t in self.terms}) == len(self.terms))


# Snapshotは契約評価用の変更前の論理値。ランタイムへの追加機能ではない。
class Snapshot:
    def value(self, target: object, attribute: str) -> object:
        """指定した生存対象の、契約に入る直前の値。対象へ書き込まない。"""
        ...


def latest_point(points: tuple[Point, ...]) -> Point:
    return max(enumerate(points), key=lambda pair: (pair[1].order, pair[0]))[1]


def length_adjustment(c: LengthConstraint, before: Snapshot) -> Vec2:
    """S2に対象端点がない場合とゼロ方向を含む、現行の選択結果。"""
    return length_projection_value(c, before)


@contract(
    requires="beforeは適用直前。c.targetの選択は生成時に確定済み",
    ensures="S2の他端AがあればA+unit(P_before-A)*S1.length_before、なければP_before",
    changes=(),
    fails="弱参照切れ。ゼロ方向は0なので等長成立を保証しない",
)
def length_projection_value(c: LengthConstraint, before: Snapshot) -> Vec2:
    ...


@contract(
    requires="adjustedは二点の線、base.order<adjusted.order",
    ensures="A_before+e*(e・(B_before-A_before))。垂直ならeを90度回転",
    changes=(),
    fails="弱参照切れ。eの単位性や補正後の非ゼロ長は保証しない",
)
def line_adjustment(c: LineConstraint, before: Snapshot) -> Vec2:
    ...


# 以下の候補条件は探索アルゴリズムではない。登録済みの証拠を引数で与える。
# G3の順序依存を持つ検索では「証拠が存在する」と「現行検索が成功する」を区別。
@dataclass(frozen=True)
class TriangleEvidence:
    equal_sides: Annotated[tuple[bool, bool, bool], "derived-evidence"]
    equal_vertices: Annotated[tuple[bool, bool, bool], "derived-evidence"]
    # equal_sides[i]はi→i+1、equal_vertices[i]は頂点iの既存角の相等。

    @property
    def congruence_reason(self) -> int | None:
        return (1 if sum(self.equal_sides) == 3 else
                2 if sum(self.equal_sides) == 2 and any(
                    not self.equal_sides[i] and self.equal_vertices[(i + 2) % 3]
                    for i in range(3)) else
                3 if sum(self.equal_sides) == 1 and any(
                    self.equal_sides[i] and self.equal_vertices[i]
                    and self.equal_vertices[(i + 1) % 3] for i in range(3)) else None)

    @property
    def similarity_allowed(self) -> bool:
        # 3組の等角を受け入れるようには改良しない。
        return sum(self.equal_vertices) == 2


def equal_radius_candidate(a: LengthSymbol, b: LengthSymbol, r: Relations) -> bool:
    return (a.circle is not None and b.circle is not None
            and r.same_radius(a.circle(), b.circle()))


def registered_length_candidate(a: LengthSymbol, b: LengthSymbol, r: Relations) -> bool:
    """手動理由108は一般のsame_length照会と異なり、同一対象でも登録が必要。"""
    return b in tuple(x() for x in (first_group(r.equal_lengths, a) or ()))


def common_circle_candidate(a: LengthSymbol, b: LengthSymbol, c: CircleArc, r: Relations) -> bool:
    return any(c.center() is common and r.on_circle(other_a, c) and r.on_circle(other_b, c)
               for common, other_a, other_b in shared_end_candidates(a, b))


def parallel_distance_candidate(a: LengthSymbol, b: LengthSymbol,
                                l1: Line, l2: Line, r: Relations) -> bool:
    return (r.parallel(l1, l2) and a.line is not None and b.line is not None
            and r.parallel(a.line(), b.line())
            and all((r.on_line(s.a(), l1) and r.on_line(s.b(), l2))
                    or (r.on_line(s.a(), l2) and r.on_line(s.b(), l1)) for s in (a, b)))


def shared_end_candidates(a: LengthSymbol, b: LengthSymbol) -> tuple[tuple[Point, Point, Point], ...]:
    return tuple((p, other_a, other_b)
                 for p, other_a in ((a.a(), a.b()), (a.b(), a.a()))
                 for q, other_b in ((b.a(), b.b()), (b.b(), b.a())) if p is q)


def vertical_candidate(a: Angle, b: Angle) -> bool:
    return (a.intersection() is b.intersection()
            and a.line_a() is b.line_a() and a.line_b() is b.line_b()
            and dot(a.rays[0], b.rays[0]) < 0 and dot(a.rays[1], b.rays[1]) < 0)


def parallel_angles_candidate(a: Angle, b: Angle, r: Relations) -> bool:
    return (len({a.line_a(), a.line_b(), b.line_a(), b.line_b()}) == 3
            and ((a.line_a() is b.line_a() and r.parallel(a.line_b(), b.line_b())
                  and dot(a.rays[0], b.rays[0]) * dot(a.rays[1], b.rays[1]) > 0)
                 or (a.line_b() is b.line_b() and r.parallel(a.line_a(), b.line_a())
                     and dot(a.rays[0], b.rays[0]) * dot(a.rays[1], b.rays[1]) > 0)))


def equal_angle_parallel_candidate(a: Angle, b: Angle, r: Relations) -> bool:
    return (a.intersection() is not b.intersection() and r.same_angle(a, b)
            and (a.line_a() is b.line_a() or a.line_b() is b.line_b()))


def supplementary_parallel_candidate(a: Angle, b: Angle) -> bool:
    # 補角の登録・和=piは実際に検査していない。
    return (a.line_b() is b.line_a() and a.direction_b == -b.direction_a
            or b.line_b() is a.line_a() and b.direction_b == -a.direction_a)


@dataclass(frozen=True)
class QuadrilateralEvidence:
    equal_opposite_sides: Annotated[tuple[bool, bool], "derived-evidence"]
    parallel_opposite_sides: Annotated[tuple[bool, bool], "derived-evidence"]
    equal_opposite_angles: Annotated[tuple[bool, bool], "derived-evidence"]
    bisected_diagonals: Annotated[tuple[bool, bool], "derived-evidence"]
    equal_adjacent_representatives: Annotated[bool, "derived-evidence"]

    def accepted_reason(self, requested: int) -> int | None:
        return (401 if requested == 401 and all(self.equal_opposite_sides) else
                402 if requested == 402 and all(self.parallel_opposite_sides) else
                403 if requested == 403 and all(self.equal_opposite_angles) else
                404 if requested in (403, 404) and any(
                    self.equal_opposite_sides[i] and self.parallel_opposite_sides[i]
                    for i in (0, 1)) else
                405 if requested == 405 and all(self.bisected_diagonals) else
                501 if requested == 501 and all(self.equal_opposite_sides)
                and self.equal_adjacent_representatives else None)


def parallelogram_parallel_candidate(a: Line, b: Line, q: Quadrilateral) -> bool:
    # ソースにない「対辺だけ」という検査は追加しない。
    return a in tuple(x() for x in q.lines) and b in tuple(x() for x in q.lines)


def parallelogram_length_candidate(a: LengthSymbol, b: LengthSymbol, q: Quadrilateral) -> bool:
    return {a.a(), a.b(), b.a(), b.b()} == {p() for p in q.points}


def diagonal_length_candidate(a: LengthSymbol, b: LengthSymbol,
                              q: Quadrilateral, intersection: Point) -> bool:
    return (a.line is not None and b.line is not None and a.line() is b.line()
            and any(common is intersection and {x, y} in (
                {q.points[0](), q.points[2]()}, {q.points[1](), q.points[3]()})
                    for common, x, y in shared_end_candidates(a, b)))


def isosceles_candidate(points: tuple[Point, Point, Point], group: tuple[LengthSymbol, ...]) -> bool:
    return len(tuple(s for s in group if s.a() in points and s.b() in points)) in (2, 3)


@contract(
    requires="a,bが生存。順序付きの角グループをそのまま渡す",
    ensures="aを含む最初の側があればその側がbを含むか、なければFalse",
    changes=(),
    fails="弱参照切れ。a==bでも登録なしならFalseとなり得る",
)
def first_angle_group_contains(relations: Relations, a: Angle, b: Angle) -> bool:
    return b in tuple(x() for x in (first_group(
        tuple(side for pair in relations.angle_groups for side in pair), a
    ) or ()))


def first_group(groups: tuple[tuple[Ref[Entity], ...], ...], entity: Entity) -> tuple[Ref[Entity], ...] | None:
    """順序付き集合族の最初の所属先。通常の集合の存在量化へ変えない。"""
    return next((group for group in groups if any(x() is entity for x in group)), None)


@contract(
    requires="生存する二線",
    ensures="一意で有限な交点の場合はA+u*eA=B+v*eBの位置。線分・半直線の端で除外しない",
    changes=(),
    fails="特異時のconsole.assertと非有限演算を忠実に再現する契約はG6",
)
def line_intersection(a: Line, b: Line) -> Vec2:
    ...


@contract(
    requires="線と円弧、または円弧二つ。円弧の角度範囲を事前条件にしない",
    ensures="線なら足±方向*sqrt(r*r-h*h)。二円ならC1+t*e±sqrt(r1*r1-t*t)*1j*e。正符号が先",
    changes=(),
    fails="線と円でh>r、二円でh2<0は現行エラー。中心一致等の非有限演算はG6",
)
def support_intersections(a: Line | CircleArc, b: CircleArc) -> tuple[Vec2, Vec2]:
    """二円のe=unit(C2-C1)、t=(r1²-r2²+|C2-C1|²)/(2|C2-C1|)。接点も二値。"""
    ...


@contract(
    requires="通常領域は|p-center|>radius>=0。現行入力がこの検査をするという意味ではない",
    ensures="結果順はtheta,-theta。d=sqrt(|p-C|²-r²)、theta=acos((d²+|p-C|²-r²)/(2*d*|p-C|))、p+unit(rot(C-p,±theta))*d",
    changes=(),
    fails="通常領域外を新たに拒否する実装は不可。JSのNaN等の完全契約はG6",
)
def tangent_positions(center: Vec2, radius: float, p: Vec2) -> tuple[Vec2, Vec2]:
    ...


@contract(
    requires="c.large.radius < |C1-C2|+c.small.radiusの計算分岐",
    ensures="相似中心はC1+unit(C1-C2)*r1*|C1-C2|/(r2-r1)。各円の接点の同じ添字を二線分の両端に対応付ける",
    changes=(),
    fails="同半径等はG6。条件不成立時は既存座標を更新しない",
)
def external_tangent_equations(c: CircleTangents) -> bool:
    ...


@contract(
    requires="順序を持つ変更一覧",
    ensures="Point.positionを対象とする変更だけを残し、同一対象について最後の変更を採用。入力の順序・値を変更しない",
    changes=(),
    fails="存在しない対象。復帰時のreverseによる一覧反転はこの関数では行わない",
)
def last_position_changes(changes: list[PropertyChange]) -> tuple[PropertyChange, ...]:
    ...


# 作図入力は宣言データ。文字列は型・受理条件・完了条件を説明する有限の表であり、
# 解釈器やイベントハンドラを実装したものではない。未形式化の入力順序はG5。
@dataclass(frozen=True)
class ToolSpec:
    name: str
    inputs: tuple[str, ...]
    completed: str
    result: str
    edit_only: bool = False


TOOLS = (
    ToolSpec("SelectionTool", ("近傍図形または空白",), "クリック/ドラッグ", "選択・点移動・空白のパン"),
    ToolSpec("PointBuilder", ("空白/線/円",), "1指定", "Point。円弧単独は受理しない"),
    ToolSpec("MidpointBuilder", ("既存点", "既存点"), "2指定", "Midpoint+二つの長さ記号+等長理由109"),
    ToolSpec("IntersectionBuilder", ("線/円弧", "線/円弧"), "2指定", "LineIntersectionまたはPairIntersection"),
    ToolSpec("LineSegmentBuilder", ("点入力", "点入力"), "2指定", "LineByPoints(kind=3)"),
    ToolSpec("PolygonBuilder", ("点入力の列",), "3頂点以上で始点を再指定", "Polygon。共通線は再利用"),
    ToolSpec("PerpendicularBuilder", ("既存点", "既存線"), "両方そろう。順不同", "FootOfPerpendicular"),
    ToolSpec("PerpendicularLineBuilder", ("既存点", "既存線"), "所属登録あり", "PerpendicularLine"),
    ToolSpec("ParallelLineBuilder", ("既存点", "既存線"), "両方そろう。順不同", "ParallelLine"),
    ToolSpec("AngleBisectorBuilder", ("共通点を持つ二線とクリック側",), "2指定", "二等分線+二角+等角理由203"),
    ToolSpec("CircleByPointBuilder", ("中心の点入力", "円周の点入力"), "2指定", "CircleByPoint"),
    ToolSpec("CircleByRadiusBuilder", ("中心の点入力", "既存長さ記号"), "2指定", "CircleByRadius"),
    ToolSpec("ArcByPointBuilder", ("中心の点入力", "始点入力", "終点入力"), "3指定", "ArcByPoint"),
    ToolSpec("ArcByRadiusBuilder", ("中心", "長さ記号/円弧", "始方向", "終方向"), "半径元と中心と二方向", "ArcByRadius"),
    ToolSpec("AngleBuilder", ("共通点を持つ二線とクリック側",), "2指定", "Angle。既知の垂直ならmark=0"),
    ToolSpec("LengthSymbolBuilder", ("二点の線または二つの点入力",), "線1指定で追加・完了通知なし/点2指定で完了", "LengthSymbol"),
    ToolSpec("TriangleCongruenceBuilder", ("既存点3個", "既存点3個"), "6指定", "合同理由1/2/3、または結果なし"),
    ToolSpec("TriangleSimilarityBuilder", ("既存点3個", "既存点3個"), "6指定", "相似理由701、または結果なし"),
    ToolSpec("LengthEqualityBuilder", ("理由", "二長さ記号", "必要な補助要素"), "理由の条件成立", "等長の記述"),
    ToolSpec("AngleEqualityBuilder", ("理由", "二角", "必要な補助要素"), "理由の条件成立", "等角の記述"),
    ToolSpec("ParallelDetectorBuilder", ("理由", "二線または二角"), "理由の条件成立", "平行の記述"),
    ToolSpec("EqualityConstraintBuilder", ("二長さ記号または二角",), "同種2指定", "LengthConstraint/AngleConstraint"),
    ToolSpec("AssumptionBuilder", ("数式文字列",), "プロンプト確定で追加・完了通知なし", "仮定。真偽検査・一般関係登録なし"),
    ToolSpec("ParallelConstraintBuilder", ("二線",), "後の線が二点の線", "LineConstraint(perpendicular=False)"),
    ToolSpec("PerpendicularConstraintBuilder", ("二線",), "後の線が二点の線", "LineConstraint(perpendicular=True)"),
    ToolSpec("QuadrilateralClassifierBuilder", ("種類", "理由", "既存点3/4個"), "分類条件成立", "平行四辺形/ひし形/二等辺"),
    ToolSpec("ShapeEquationBuilder", ("理由", "名前付き角または既存頂点"), "Enter/必要数", "図形由来の等式"),
    ToolSpec("ExprTransformBuilder", ("理由", "式の部分", "必要なら除数"), "Enter/除数確定", "式変形結果"),
    ToolSpec("PropositionBuilder", ("種類", "二角/二長さ記号/等式文字列"), "必要数", "等角/等長命題。等式命題は失敗"),
    ToolSpec("TextBlockBuilder", ("位置",), "1指定", "TextBlock(text='Text')"),
    ToolSpec("RangeTool", ("矩形",), "ドラッグ終端", "境界を含む点だけの集合", True),
    ToolSpec("EllipseBuilder", ("中心", "軸上の点", "第三位置"), "3指定", "Ellipse", True),
    ToolSpec("CirclePointTangentBuilder", ("円", "既存点"), "両方そろう", "PointTangents", True),
    ToolSpec("CircleCircleTangentBuilder", ("円", "円"), "2指定", "CircleTangents", True),
    ToolSpec("DimensionLineBuilder", ("既存点", "既存点", "離れ位置"), "3指定", "DimensionLine+初期TeX", True),
    ToolSpec("StatementBuilder", ("対象指定とCtrl集合指定",), "逐次追加", "一般の記述。空欄からの表示に失敗経路", True),
    ToolSpec("MotionBuilder", ("点ドラッグ/属性編集",), "ツール選択で生成", "Motion", True),
)


# 理由コードは現在の保存値を維持する。空欄/不使用は生成機能を増やさない。
REASONS = {
    "length": {101: "radii", 102: "common-circle", 103: "parallel-distance",
               105: "congruent", 106: "parallelogram-sides", 107: "diagonal-halves",
               108: "registered-equality", 109: "midpoint-auto-only"},
    "angle": {201: "vertical", 202: "parallel", 203: "bisector-auto-only",
              204: "congruent", 205: "parallelogram", 206: "similar", 207: "isosceles-base"},
    "parallel": {601: "parallelogram", 602: "equal-angles", 603: "supplementary-name-only"},
    "classification": {401: "opposite-lengths", 402: "opposite-parallels", 403: "opposite-angles",
                       404: "one-equal-parallel-pair", 405: "diagonal-halves", 501: "rhombus", 521: "isosceles"},
    "shape-equation": {51: "angle-chain=pi", 52: "outer=sum-inner", 53: "unimplemented-length-sum",
                       54: "triangle-sum=pi", 55: "quadrilateral-sum=2*pi", 56: "exterior-angle"},
    "transform": {151: "transpose", 152: "common-value", 153: "add", 154: "substitute",
                  155: "divide", 156: "unimplemented-arg-shift"},
    "proposition": {251: "angle", 252: "length", 253: "equation-fails"},
}


@dataclass(frozen=True)
class AngleEquationEvidence:
    names: tuple[str, ...]
    chain_connected: Annotated[bool, "derived-evidence"]
    end_rays_opposite: Annotated[bool, "derived-evidence"]
    outer_matches_ends: Annotated[bool, "derived-evidence"]
    polygon_vertex_count: Annotated[int | None, "derived-evidence"]
    exterior_matches: Annotated[bool, "derived-evidence"]

    def accepts(self, reason: int) -> bool:
        return (all(self.names) and
                ((reason == 51 and self.chain_connected and self.end_rays_opposite)
                 or (reason == 52 and len(self.names) >= 3 and self.chain_connected and self.outer_matches_ends)
                 or (reason == 54 and self.polygon_vertex_count == len(self.names) == 3)
                 or (reason == 55 and self.polygon_vertex_count == len(self.names) == 4)
                 or (reason == 56 and len(self.names) == 3 and self.exterior_matches)))


# GUIとの境界は入力と出力の関係だけを記す。描画命令の列ではない。
@dataclass(frozen=True)
class Primitive:
    kind: Literal["disk", "circle", "line", "arc", "ellipse", "polygon", "text"]
    positions: tuple[Vec2, ...]
    numbers: tuple[float, ...] = ()
    color: str = FOREGROUND
    width: float = 3.0
    fill: bool = False
    text: str = ""


MODE_COLORS = {"depend": "blue", "depend1": "Aqua", "depend2": "lime",
               "target": "red", "target1": "orange", "target2": "magenta"}
HIT_PRIORITY = (Point, LengthSymbol, Angle, Line, CircleArc)
PROPERTY_RULES = {
    "interval": (0.0, 10000.0, 0.1),
    "lengthKind": (0, 3, 1),
    "other-number": (-100.0, 100.0, 0.1),
    "lineKind": (0, 1, 2, 3),
    "angleMark": (0, 1, 2, 3, 4),
    "play-mode-properties": ("name", "reason", "selectedShapes", "auxiliaryShapes"),
    "unrecorded": ("image-selection", "boolean", "textarea", "caption-drag", "direct-term-move", "color"),
    "color-change-applied": False,
    "coordinate-input": False,
    "delete-button-connected": False,
}


def geometry_visible(shape: Shape, view: View) -> bool:
    return shape.visible or (view.edit and view.play_mode == "stop")


def snapped(p: Vec2, span: Vec2 | None) -> Vec2:
    # Pythonの銀行丸めでなくJavaScriptのMath.roundを使う契約。
    return p if span is None else complex(js_round(p.real / span.real) * span.real,
                                         js_round(p.imag / span.imag) * span.imag)


@contract(
    requires="有限のv",
    ensures="結果nは整数で n-0.5<=v<n+0.5。負のゼロの符号の完全再現はG6",
    changes=(),
    fails="非有限の入力の忠実な数値契約はG6",
)
def js_round(v: float) -> int:
    ...


def wheel_range(view: View, p: Vec2, delta: float) -> tuple[Vec2, Vec2]:
    return (view.minimum - (p - view.minimum) * (0.002 * delta),
            view.maximum + (view.maximum - p) * (0.002 * delta))


UNRESOLVED = {
    "G1": "所有と寿命：共有グラフは表現可能だが、GC・undo・全消去の回収時点は未定",
    "G2": "更新の時点：常時計算への置換では欠けた依存・複数回補正・保存方向を再現できない",
    "G3": "探索と関係群：先頭探索・重複群・登録中の例外と部分変更を存在命題だけで再現できない",
    "G4": "競合・履歴：複数制約の適用順、undoの部分変更、Motion復帰の一覧反転",
    "G5": "GUI入力履歴：ツールの途中状態とエラー時の全遷移は未形式化",
    "G6": "数値：JSのNaN/Infinity/符号付きゼロとPythonの例外の差",
    "G7": "画面・音声：DOMレイアウト、当たり判定の異常系、音声境界の完全一致",
    "G8": "数式：既存構文・簡約・部分選択の同一性の完全な論理仕様は未抽出",
}


# 共通ライブラリの外部仕様。requires/ensures/changes/failsは契約の四欄。
# 日本語の欄は未機械化の契約であり、証明済みの公理としては使用しない。
@contract(
    requires="p,ownerは生存。線/円弧の所属を付ける生成またはドラッグの要求",
    ensures="線ならprojected(candidate,A,e)、円弧ならradial(candidate,C,r)の座標。支持図形の範囲で切らない",
    changes=("p.position", "ArcByRadius.start-or-end-if-applicable", "caption-placement", "changed-flags"),
    fails="弱参照切れ。複数所属ならドラッグの側がこの操作を要求しない",
)
def place_on_support(p: Point, owner: Line | CircleArc, candidate: Vec2) -> None:
    """不変: 他の点の座標、所有関係、履歴。順序付き再補正との合成はG2/G4。"""
    ...


@contract(
    requires="同一Session内の生存対象。requestedは登録する関係の種類",
    ensures="登録事実と印/名前の変更は記述文書のR1。数学的真偽を新たに判定しない",
    changes=("Document.relations", "relation-log", "selected-marks-and-names", "used-reasons"),
    fails="別々の既存等角群/平行群への登録は失敗し得る。途中変更の巻戻しは保証しない",
)
def register_conclusion(document: Document, requested: Statement | Constraint) -> None:
    """不変: 点の座標。座標補正の契約と同時に一つの操作として実装したとはしない。G3。"""
    ...


@contract(
    requires="入力文字列。math_parserは既存parserの受理構文",
    ensures="受理時に入力と同じ式構造/係数を表すroot。全ノードはSession.termsが一度だけ所有する",
    changes=("Session.terms", "term-id-counter"),
    fails="既存構文に対する構文エラー。同じ数式を任意の新構文で受理する機能は追加しない",
)
def parse_expression(session: Session, text: str) -> Ref[MathTerm]:
    """不変: 幾何、操作記録。受理言語の完全定義はG8。"""
    ...


@contract(
    requires="根付き数式の生存ノード。sourceは変更前の式",
    ensures="別ノードによる構造的に同じ式。parent/childrenはコピー内で対応し、元と共有しない",
    changes=("Session.terms", "term-id-counter"),
    fails="弱参照切れ、既存の式の親子構造の不整合",
)
def copy_expression(session: Session, source: MathTerm) -> Ref[MathTerm]:
    """不変: 元の式、図形、操作記録。値の一致とノードの同一性は別。"""
    ...


@contract(
    requires="reasonと選択数/式構造が記述文書M1の条件を満たす",
    ensures="M1に示す式を結果とする。元式を結果の式に置き換えない。共通値の理由だけ角の登録も行う",
    changes=("Session.terms", "new-result", "source-highlighting", "angle-relations-for-reason-152"),
    fails="部分式不一致、選択数不一致、未実装理由156。除数非零の証明は追加しない",
)
def transform_expression(session: Session, reason: int,
                         terms: tuple[Ref[MathTerm], ...], divisor: str | None) -> Ref[MathTerm]:
    """不変: 図形の座標。元式の文字色は変わり得る。完全な係数規則はG8。"""
    ...


@contract(
    requires="既存の式構造が正しいroot",
    ensures="既存簡約の範囲で、定数係数、入れ子加算、共通定数因子、同類項、分数を整理した式",
    changes=("target-formula", "target-highlighting", "new-terms"),
    fails="構造不正、演算での例外。全ての数学的等価式を同じ標準形にする保証はない",
)
def simplify_expression(session: Session, root: MathTerm) -> Ref[MathTerm]:
    """不変: 無関係な式・幾何。完全な書換え仕様と証明はG8。"""
    ...


@contract(
    requires="operationsは現在の順序付き操作列",
    ensures="version=3,operationsのJSON。各op固有項目だけを出力し、clickの座標はJSのtoFixed(2)相当",
    changes=(),
    fails="保存対象に別形式を混在させない。特殊数値の表現はG6",
)
def encode_operations(operations: tuple[Operation, ...]) -> str:
    """不変: 全アプリ状態。JSONの字下げは4スペース。図形スナップショットは含めない。"""
    ...


@contract(
    requires="JSONから得たデータ。内部に正しいopがあることは前提にしない",
    ensures="外形検査通過後に作図を消去し、既知の7種のopを順序通り返す。version省略/有限数値>=3を受理",
    changes=("current-canvas-and-index", "history", "operations", "relations", "text-base", "visible-text",
             "widget-id-counter", "class-counters", "operation-id-counter"),
    fails="旧形式/不正外形は消去前に失敗。未知opは消去後に失敗。原状回復しない",
)
def decode_operations(document: Document, json_value: object) -> tuple[Operation, ...]:
    """不変: Document.undoを空にする保証はない。各opの全フィールドを検査する保証もない。"""
    ...


@contract(
    requires="同一対象の同一属性の記録と操作列が識別可能",
    ensures="最初の既存property記録があればそのvalueだけ変更。なければ末尾に一件追加",
    changes=("Document.operations",),
    fails="記録対象の属性による。複数選択は先頭対象のidだけを記録",
)
def record_input_property(document: Document, target_id: str, attribute: str,
                          value: str | float | int) -> None:
    """不変: 他の操作の順序。プロパティの実適用はこの契約に含めない。"""
    ...


@contract(
    requires="有限の画面寸法と正常な表示範囲。primitivesは表示対象だけを含む",
    ensures="線/円/円弧/楕円/多角形/文字の外観を指定座標・色・線幅・塗りで表す。入力レコードを変更しない",
    changes=("canvas-pixels", "DOM-text-placement-if-requested"),
    fails="ブラウザー資源喪失、描画APIの不正半径等。非有限入力を新規に修正しない",
)
def render_primitives(view: View, primitives: tuple[Primitive, ...]) -> None:
    """不変: 全ての作図・関係・操作記録。ピクセル完全一致の仕様はG7。"""
    ...


@contract(
    requires="DOMの文字表示とフォントを指定できる環境",
    ensures="文字の幅/高さ/選択可能な項の矩形をピクセル単位で返す。TeXと通常文字を区別する",
    changes=("measurement-DOM-only",),
    fails="TeX構文エラー、フォント/DOM未準備。環境間で同一寸法は保証しない",
)
def measure_text(text: str, is_tex: bool) -> tuple[float, float]:
    """不変: 数式の構造、図形の座標。項IDとDOMの対応の完全仕様はG7/G8。"""
    ...


@contract(
    requires="ブラウザー音声機能を利用できること。textは翻訳後の説明文",
    ensures="字幕にtextを表示し、muteでなければ発話要求。完了または取消を結果として区別する",
    changes=("speech-queue", "subtitle", "presentation-highlighting"),
    fails="音声機能/音声が利用不能。音声境界通知の精度、発音、実時間は保証しない",
)
def narrate(text: str, mute: bool, language: str) -> Literal["finished", "cancelled", "failed"]:
    """不変: 図形座標・論理関係。sourceのUI接続による全順序の再現はG5/G7。"""
    ...


@contract(
    requires="有限の待ち時間。modeは呼出時の再生状態",
    ensures="通常は指定待ち、早送りは共通sleepの1ms相当。実時間の厳密一致は保証しない",
    changes=("clock-and-presentation-progress",),
    fails="環境終了。停止で全ての待ちを即座に取り消す保証はない",
)
def presentation_wait(milliseconds: float, mode: str) -> None:
    ...


# 不成立/未接続を完成した機能にしないための境界宣言。
UNAVAILABLE_PATHS = {
    "length-reason-109-manual": "例外。中点作図時の自動生成だけは存在",
    "angle-reason-203-manual": "二角指定後に生成されない。二等分線作図時の自動生成は存在",
    "shape-equation-53": "例外",
    "transform-156-finish": "例外。矢印キーの直接操作は別経路",
    "equation-proposition-253": "selectedShapes=[]と必要なTextBlock一個が矛盾し例外",
    "trapezoid-classification": "列挙名のみ。ツール入力と生成なし",
    "color-application": "入力部品だけ。変更通知の接続なし",
    "individual-delete": "処理はあるがボタンの接続なし",
    "save-motion-changes": "変更一覧を保存する専用操作なし",
    "complete-replay-resume": "停止後に未消費操作を保持して続行する一時停止ではない",
}
