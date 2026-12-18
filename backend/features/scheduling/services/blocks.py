"""Canonical class-block loading shared by board reads and schedule edits."""

import math
from dataclasses import dataclass, field
from datetime import time as time_value
from uuid import UUID

from sqlalchemy import and_, select
from sqlalchemy.ext.asyncio import AsyncSession

from models import (
    ClassInstructorAssignment,
    ClassSchedule,
    ClassSection,
    Course,
    CourseOffering,
    CourseOfferingEligibility,
    Curriculum,
    CurriculumCourse,
    OfferingComponent,
    Room,
    ScheduleEditLog,
    StudyProgram,
    User,
)
from schemas import BoardConflictItem
from scheduling_common import non_scheduled_course_ids, university_course_ids

from ..conflicts import ConflictBlock, detect_conflicts


@dataclass
class Block:
    class_section_id: UUID
    section_code: str
    course_code: str
    course_name: str
    course_id: UUID
    credits: int
    study_program_id: UUID | None
    study_program_code: str
    study_program_name: str
    class_schedule_id: UUID | None
    day_of_week: int = 0
    start_hour: int = 0
    end_hour: int = 0
    room_id: UUID | None = None
    room_label: str = ""
    curriculum_course_ids: set[UUID] = field(default_factory=set)
    curriculum_program_ids: dict[UUID, UUID] = field(default_factory=dict)
    study_program_ids: set[UUID] = field(default_factory=set)
    study_program_codes: dict[UUID, str] = field(default_factory=dict)
    study_program_names: dict[UUID, str] = field(default_factory=dict)
    lecturer_keys: set[str] = field(default_factory=set)
    lecturers: list[str] = field(default_factory=list)
    assigned_lecturer_id: UUID | None = None
    assigned_lecturer_name: str | None = None
    assigned_curriculum_course_id: UUID | None = None
    state: str = "draft"
    is_manually_edited: bool = False

    @property
    def section_id(self) -> UUID:
        return self.class_section_id

    @property
    def schedule_id(self) -> UUID | None:
        return self.class_schedule_id

    @property
    def program_id(self) -> UUID | None:
        return self.study_program_id

    @property
    def program_code(self) -> str:
        return self.study_program_code

    @property
    def program_ids(self) -> set[UUID]:
        return self.study_program_ids

    @property
    def day(self) -> int:
        return self.day_of_week

    @property
    def start(self) -> int:
        return self.start_hour

    @property
    def end(self) -> int:
        return self.end_hour

    @property
    def lecturer_names(self) -> list[str]:
        return self.lecturers

    @property
    def room_key(self) -> str:
        if self.room_id is not None:
            return f"id:{self.room_id}"
        if self.room_label:
            return f"name:{self.room_label.strip().casefold()}"
        return ""


def _hour(value: time_value | None, *, ceiling: bool = False) -> int:
    if value is None:
        return 0
    minutes = value.hour * 60 + value.minute
    return math.ceil(minutes / 60) if ceiling else minutes // 60


async def load_blocks(
    db: AsyncSession,
    period_id: UUID,
    *,
    exclude_university_courses: bool = False,
    active_lecturer_only: bool = False,
) -> list[Block]:
    edited = (
        select(ScheduleEditLog.id)
        .where(
            ScheduleEditLog.class_section_id == ClassSection.class_section_id,
            ScheduleEditLog.is_manual_edit.is_(True),
            ScheduleEditLog.before_state.has_key("day_of_week"),
        )
        .exists()
    )
    user_join = User.user_id == ClassInstructorAssignment.user_id
    if active_lecturer_only:
        user_join = and_(
            user_join,
            User.is_active.is_(True),
            User.role == "lecturer",
        )
    query = (
        select(
            ClassSection.class_section_id.label("class_section_id"),
            ClassSection.section_code.label("section_code"),
            Course.course_id.label("course_id"),
            Course.course_code.label("course_code"),
            Course.course_name.label("course_name"),
            CurriculumCourse.credits_total.label("credits"),
            StudyProgram.study_program_id.label("study_program_id"),
            StudyProgram.program_code.label("study_program_code"),
            StudyProgram.program_name.label("study_program_name"),
            ClassSchedule.class_schedule_id.label("class_schedule_id"),
            ClassSchedule.day_of_week.label("day_of_week"),
            ClassSchedule.start_time.label("start_time"),
            ClassSchedule.end_time.label("end_time"),
            ClassSchedule.room_id.label("room_id"),
            ClassSchedule.room_name.label("room_name"),
            Room.room_code.label("room_code"),
            CurriculumCourse.curriculum_course_id.label("curriculum_course_id"),
            edited.label("is_manually_edited"),
            ClassInstructorAssignment.user_id.label("assigned_user_id"),
            ClassInstructorAssignment.curriculum_course_id.label(
                "assigned_curriculum_course_id"
            ),
            User.full_name.label("assigned_name"),
        )
        .join(
            OfferingComponent,
            ClassSection.offering_component_id
            == OfferingComponent.offering_component_id,
        )
        .join(
            CourseOffering,
            OfferingComponent.course_offering_id
            == CourseOffering.course_offering_id,
        )
        .join(Course, CourseOffering.course_id == Course.course_id)
        .outerjoin(
            CourseOfferingEligibility,
            CourseOfferingEligibility.course_offering_id
            == CourseOffering.course_offering_id,
        )
        .outerjoin(
            CurriculumCourse,
            CurriculumCourse.curriculum_course_id
            == CourseOfferingEligibility.curriculum_course_id,
        )
        .outerjoin(
            Curriculum,
            Curriculum.curriculum_id == CurriculumCourse.curriculum_id,
        )
        .outerjoin(
            StudyProgram,
            StudyProgram.study_program_id == Curriculum.study_program_id,
        )
        .outerjoin(
            ClassSchedule,
            ClassSchedule.class_section_id == ClassSection.class_section_id,
        )
        .outerjoin(Room, Room.room_id == ClassSchedule.room_id)
        .outerjoin(
            ClassInstructorAssignment,
            and_(
                ClassInstructorAssignment.class_section_id
                == ClassSection.class_section_id,
                ClassInstructorAssignment.academic_period_id == period_id,
                ClassInstructorAssignment.is_active.is_(True),
            ),
        )
        .outerjoin(User, user_join)
        .where(
            CourseOffering.academic_period_id == period_id,
            Course.course_id.not_in(non_scheduled_course_ids()),
        )
        .order_by(
            StudyProgram.program_code,
            Course.course_code,
            ClassSection.section_code,
            ClassSchedule.day_of_week,
            ClassSchedule.start_time,
        )
    )
    if exclude_university_courses:
        query = query.where(Course.course_id.not_in(university_course_ids()))

    rows = (await db.execute(query)).all()
    blocks: dict[tuple[UUID, UUID | None], Block] = {}
    for row in rows:
        key = (row.class_section_id, row.class_schedule_id)
        block = blocks.get(key)
        if block is None:
            block = Block(
                class_section_id=row.class_section_id,
                section_code=row.section_code,
                course_code=row.course_code,
                course_name=row.course_name,
                course_id=row.course_id,
                credits=row.credits or 0,
                study_program_id=row.study_program_id,
                study_program_code=row.study_program_code or "",
                study_program_name=row.study_program_name or "",
                class_schedule_id=row.class_schedule_id,
                day_of_week=row.day_of_week or 0,
                start_hour=_hour(row.start_time),
                end_hour=_hour(row.end_time, ceiling=True),
                room_id=row.room_id,
                room_label=row.room_code or row.room_name or "",
                is_manually_edited=bool(row.is_manually_edited),
                lecturer_keys=(
                    {str(row.assigned_user_id)} if row.assigned_user_id else set()
                ),
                lecturers=[row.assigned_name] if row.assigned_name else [],
                assigned_lecturer_id=row.assigned_user_id,
                assigned_lecturer_name=row.assigned_name,
                assigned_curriculum_course_id=row.assigned_curriculum_course_id,
            )
            blocks[key] = block
        if row.study_program_id is not None:
            block.study_program_ids.add(row.study_program_id)
            block.study_program_codes[row.study_program_id] = (
                row.study_program_code or ""
            )
            block.study_program_names[row.study_program_id] = (
                row.study_program_name or ""
            )
        if row.curriculum_course_id is not None:
            block.curriculum_course_ids.add(row.curriculum_course_id)
            if row.study_program_id is not None:
                block.curriculum_program_ids[row.curriculum_course_id] = (
                    row.study_program_id
                )
    return list(blocks.values())


def class_label(block: Block) -> str:
    programs = "/".join(
        block.study_program_codes[program_id]
        for program_id in sorted(block.study_program_ids, key=str)
        if block.study_program_codes.get(program_id)
    )
    label = f"{block.course_code} {block.section_code}".strip()
    return f"{label} ({programs})" if programs else label


def detect_block_conflicts(
    blocks: list[Block], *, detailed: bool = True
) -> list[BoardConflictItem]:
    return detect_conflicts(
        [
            ConflictBlock(
                section_id=block.class_section_id,
                day=block.day_of_week,
                start=block.start_hour,
                end=block.end_hour,
                room_id=block.room_id,
                room_code=block.room_label,
                lecturer_ids=frozenset(UUID(key) for key in block.lecturer_keys),
                lecturer_names=(
                    {UUID(key): block.lecturers[0] for key in block.lecturer_keys}
                    if block.lecturers
                    else {}
                ),
                section_label=class_label(block),
                detailed=detailed,
            )
            for block in blocks
        ]
    )
