from datetime import date, datetime, time
from typing import List, Optional, Dict, Literal, Any
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from academics import MAX_SKS_PER_SEMESTER, TOTAL_SKS_FOR_GRADUATION
from settings import ACCESS_TOKEN_EXPIRE_SECONDS

class OllamaHealthDetail(BaseModel):
    online: bool
    host: str
    default_model: str


class HealthResponse(BaseModel):
    status: str = "healthy"
    service: str = "FTMM Compass AI Planner Gateway"
    chatbot_service_online: bool = False
    chatbot_model: Optional[str] = None
    ollama_online: bool = False
    default_model: Optional[str] = None
    ollama: Optional[OllamaHealthDetail] = None
    database_online: bool = False
    active_streams: int = 0
    first_token_latency_ms: Optional[float] = None
    last_stream_duration_ms: Optional[float] = None

class StudentProfile(BaseModel):
    program_studi: Optional[str] = Field(
        None, description="Nama program studi resmi FTMM (e.g. Rekayasa Perangkat Lunak, Teknologi Sains Data)"
    )
    semester_saat_ini: Optional[int] = Field(
        None, ge=1, le=14, description="Semester yang sedang ditempuh mahasiswa (1-14)"
    )
    riwayat_matkul_lulus: List[str] = Field(
        default_factory=list, description="Daftar nama atau kode mata kuliah yang sudah lulus"
    )
    minat_fokus: List[str] = Field(
        default_factory=list, description="Bidang minat/spesialisasi karir (e.g. Data Science, Machine Learning, Web Backend)"
    )
    target_kelulusan_semester: int = Field(
        8, ge=7, le=8, description="Target semester untuk lulus (7 atau 8)"
    )
    maks_sks_per_semester: int = Field(
        24, ge=12, le=24, description="Batas maksimum SKS per semester"
    )
    ips_terakhir: Optional[float] = Field(
        None, ge=0.0, le=4.0, description="IPS semester terakhir dari basis data akademik"
    )
    ipk: Optional[float] = Field(
        None, ge=0.0, le=4.0, description="IPK kumulatif dari basis data akademik"
    )
    sks_lulus: Optional[int] = Field(
        None, ge=0, le=160, description="Total SKS lulus dari basis data akademik"
    )
    is_confirmed_by_user: bool = Field(
        False, description="Apakah mahasiswa sudah mengonfirmasi ringkasan data profil"
    )


class CourseModel(BaseModel):
    id: str = ""
    code: Optional[str] = None
    name: str
    credits: int = 3
    semester: int = 1
    type: Literal["Wajib", "Pilihan"] = "Pilihan"
    parity: Literal["odd", "even"] = "odd"
    desc: str = ""
    program: Optional[str] = None
    lecturer: Optional[str] = None
    prerequisites: List[str] = Field(default_factory=list)
    is_active: bool = True
    course_scope: str = "program_studi"
    curriculum_year: Optional[int] = None
    semester_fixed: bool = True
class AdminCourseCreateRequest(BaseModel):
    course_code: str = Field(..., min_length=1, max_length=30)
    course_name: str = Field(..., min_length=1, max_length=200)
    program_name: str = Field(..., min_length=1)
    credits: int = Field(3, ge=1, le=24)
    recommended_semester: int = Field(1, ge=1, le=8)
    term: Literal["ganjil", "genap"] = "ganjil"
    course_type: Literal["Wajib", "Pilihan"] = "Pilihan"
    description: Optional[str] = ""
    lecturer: Optional[str] = None
    prerequisites: List[str] = Field(default_factory=list)

class AdminCourseUpdateRequest(BaseModel):
    course_code: Optional[str] = Field(None, min_length=1, max_length=30)
    course_name: Optional[str] = Field(None, min_length=1, max_length=200)
    program_name: Optional[str] = Field(None, min_length=1)
    credits: Optional[int] = Field(None, ge=1, le=24)
    recommended_semester: Optional[int] = Field(None, ge=1, le=8)
    term: Optional[Literal["ganjil", "genap"]] = None
    course_type: Optional[Literal["Wajib", "Pilihan"]] = None
    description: Optional[str] = None
    lecturer: Optional[str] = None
    is_active: Optional[bool] = None
    prerequisites: Optional[List[str]] = None


class PlacedCourseModel(CourseModel):
    status: Literal["completed", "planned", "wishlist"] = "planned"


class PlanValidationRequest(BaseModel):
    program_studi: str
    semester_saat_ini: int
    riwayat_matkul_lulus: List[str] = Field(default_factory=list)
    maks_sks_per_semester: int = MAX_SKS_PER_SEMESTER
    plan: Dict[int, List[PlacedCourseModel]]


class PlanValidationResponse(BaseModel):
    is_valid: bool
    errors: List[str] = Field(default_factory=list)
    warnings: List[str] = Field(default_factory=list)
    total_credits: int = 0
    total_sks_planned: int = 0
    semester_credits: Dict[int, int] = Field(default_factory=dict)
    details_per_semester: Dict[int, Dict[str, Any]] = Field(default_factory=dict)


class CourseSearchItem(CourseModel):
    score: float = 0.0


class CourseSearchResponse(BaseModel):
    source: str = "chatbot_ssot"
    query: str
    program_studi: Optional[str] = None
    curriculum_year: Optional[int] = None
    total_hits: int = 0
    results: List[CourseSearchItem] = Field(default_factory=list)

class PlanPayloadSummary(BaseModel):
    program_studi: str
    current_semester: int
    target_semester: int
    total_credits: int
    focus_tracks: List[str] = Field(default_factory=list)
    note: Optional[str] = ""


class DegreePlanPayload(BaseModel):
    action: Literal["APPLY_DEGREE_PLAN"] = "APPLY_DEGREE_PLAN"
    summary: PlanPayloadSummary
    plan: Dict[int, List[PlacedCourseModel]] = Field(default_factory=dict)


PlanningStatus = Literal["planned", "wishlist"]


class DegreePlanItemRequest(BaseModel):
    course_code: str = Field(min_length=1, max_length=40)
    planned_semester: int = Field(ge=1, le=14)
    planning_status: PlanningStatus = "planned"


class DegreePlanItemsRequest(BaseModel):
    items: List[DegreePlanItemRequest] = Field(default_factory=list, max_length=200)


class DegreePlanCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    items: List[DegreePlanItemRequest] = Field(default_factory=list, max_length=200)


class DegreePlanUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    status: Optional[Literal["draft", "active"]] = None


class DegreePlanItemResponse(BaseModel):
    id: str
    course_id: str
    code: str
    name: str
    credits: int
    semester: int
    semester_fixed: bool = True
    type: Literal["Wajib", "Pilihan"]
    parity: Literal["odd", "even"]
    desc: str = ""
    planning_status: PlanningStatus = "planned"


class DegreePlanResponse(BaseModel):
    id: str
    name: str
    status: Literal["draft", "active", "archived"]
    created_at: datetime
    updated_at: datetime
    items: List[DegreePlanItemResponse] = Field(default_factory=list)


class DegreePlanListResponse(BaseModel):
    data: List[DegreePlanResponse] = Field(default_factory=list)
    meta: Dict[str, int] = Field(default_factory=dict)


class DegreePlanCatalogResponse(BaseModel):
    data: List[CourseModel] = Field(default_factory=list)


RecordStatus = Literal["taking", "passed", "failed", "transferred"]


class CourseRecordPeriod(BaseModel):
    academic_year_start: int
    term: str
    label: str


class CourseRecordResponse(BaseModel):
    id: str
    course_id: str
    code: str
    name: str
    credits: int
    semester: int
    semester_fixed: bool = True
    type: Literal["Wajib", "Pilihan"]
    parity: Literal["odd", "even"]
    desc: str = ""
    record_status: RecordStatus
    final_grade: Optional[str] = None
    completed_at: Optional[date] = None
    period: CourseRecordPeriod


class CourseRecordListResponse(BaseModel):
    data: List[CourseRecordResponse] = Field(default_factory=list)
    meta: Dict[str, int] = Field(default_factory=dict)


class CourseRecordCreateRequest(BaseModel):
    course_code: str = Field(min_length=1, max_length=40)
    final_grade: str = Field(min_length=1, max_length=2)


class ChatMessage(BaseModel):
    role: Literal["user", "assistant", "system"]
    content: str
    plan_payload: Optional[DegreePlanPayload] = None


class ChatRequest(BaseModel):
    message: str
    history: List[ChatMessage] = Field(default_factory=list)
    student_profile: Optional[StudentProfile] = None
    session_id: Optional[str] = None


class ChatResponse(BaseModel):
    reply: str
    updated_profile: StudentProfile
    plan_payload: Optional[DegreePlanPayload] = None
    widget_payload: Optional[Dict[str, Any]] = None
    action_type: Optional[str] = None
    missing_slots: List[str] = Field(default_factory=list)
    routing_mode: Optional[str] = None
    latency_ms: Optional[float] = None


class LoginRequest(BaseModel):
    identifier: str
    password: str


class UserStudentProfileResponse(BaseModel):
    student_number: Optional[str] = None
    study_program: Optional[str] = None
    program_code: Optional[str] = None
    admission_year: Optional[int] = None
    current_semester: Optional[int] = None

class UserProfileUpdateRequest(BaseModel):
    phone_number: Optional[str] = Field(None, max_length=30, description="Nomor telepon atau WhatsApp aktif")
    bio: Optional[str] = Field(None, max_length=500, description="Bio atau deskripsi singkat akademik")
    career_interests: Optional[List[str]] = Field(default_factory=list, description="Minat atau fokus bidang karir")
    model_config = ConfigDict(extra="forbid")



class UserResponse(BaseModel):
    user_id: str
    email: str
    full_name: str
    role: str
    auth_provider: str = "Kata sandi lokal"
    academic_identifier: Optional[str] = None
    unit_name: Optional[str] = None
    phone_number: Optional[str] = None
    bio: Optional[str] = None
    career_interests: List[str] = Field(default_factory=list)
    permissions: List[str] = Field(default_factory=list)
    student_profile: Optional[UserStudentProfileResponse] = None
    needs_revalidation: bool = False
    is_program_coordinator: bool = False

class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int = ACCESS_TOKEN_EXPIRE_SECONDS
    user: UserResponse


class RegisterRequest(BaseModel):
    email: str = Field(..., max_length=255)
    full_name: str = Field(..., min_length=2, max_length=150)
    student_number: str = Field(..., min_length=3, max_length=30)
    admission_year: int = Field(...)
    password: str = Field(..., min_length=8, max_length=128)
    study_program_code: Optional[str] = Field(None, max_length=20)


class RegisterResponse(LoginResponse):
    recovery_code: str


class RecoverRequest(BaseModel):
    recovery_code: str = Field(..., min_length=1, max_length=64)
    new_password: str = Field(..., min_length=8, max_length=128)


class RecoverResponse(BaseModel):
    message: str
    recovery_code: str


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(..., min_length=8, max_length=128)


class ChangePasswordResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int = ACCESS_TOKEN_EXPIRE_SECONDS
    message: str


class AccountResponse(BaseModel):
    user_id: str
    email: str
    full_name: str
    role: str
    is_active: bool = True
    status: str = "active"
    student_number: Optional[str] = None
    employee_number: Optional[str] = None
    is_program_coordinator: bool = False
    created_at: Optional[str] = None
    needs_revalidation: bool = False
    study_program: Optional[str] = None
    study_program_id: Optional[str] = None
    admission_year: Optional[int] = None
    current_semester: Optional[int] = None
    anonymized_at: Optional[str] = None


class AccountListResponse(BaseModel):
    data: List[AccountResponse] = Field(default_factory=list)
    meta: Dict[str, int] = Field(default_factory=dict)


class AccountUpdateRequest(BaseModel):
    is_active: bool
    reason: Optional[str] = None


class AccountUpdateResponse(BaseModel):
    data: AccountResponse


class ResetPasswordResponse(BaseModel):
    message: str
    temporary_password: str

class ResetPasswordRequest(BaseModel):
    reason: Optional[str] = None


class AdminAuthorityTraceResponse(BaseModel):
    trace_id: str
    actor_user_id: str
    actor_snapshot: str
    target_user_id: str
    target_snapshot: str
    action: str
    field_name: Optional[str] = None
    old_value: Optional[str] = None
    new_value: Optional[str] = None
    reason: Optional[str] = None
    created_at: str


class AdminProfileUpdateRequest(BaseModel):
    study_program_id: UUID
    admission_year: int
    student_number: str
    current_semester: int
    reason: str
    model_config = ConfigDict(extra="forbid")


class AnonymizeRequest(BaseModel):
    confirmation: str
    reason: str

class PollingPeriodResponse(BaseModel):
    period_id: str
    academic_year: str
    term: Literal["ganjil", "genap"]
    target_semester_type: Literal["ganjil", "genap"]
    start_date: str
    end_date: str
    status: Literal["upcoming", "open", "closed"] = "open"
    is_active: bool
    min_quorum: int
    max_votes_per_student: int
    description: Optional[str] = None


class CreatePollingPeriodRequest(BaseModel):
    title: str
    academic_year: str
    target_term: Literal["ganjil", "genap"]
    target_semester: int = Field(..., ge=1, le=8)
    start_date: str
    end_date: str
    status: Literal["upcoming", "open", "closed"] = "upcoming"
    min_quota_threshold: int = 15
    max_votes_per_student: int = 3
    description: Optional[str] = None


class UpdatePollingPeriodRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: Optional[str] = Field(None, min_length=1, max_length=200)
    academic_year: Optional[str] = Field(None, min_length=1, max_length=20)
    target_term: Optional[Literal["ganjil", "genap"]] = None
    target_semester: Optional[int] = Field(None, ge=1, le=8)
    start_date: Optional[str] = None
    end_date: Optional[str] = None
    status: Optional[Literal["upcoming", "open", "closed"]] = None
    min_quota_threshold: Optional[int] = Field(None, ge=0)
    max_votes_per_student: Optional[int] = Field(None, ge=1, le=10)
    description: Optional[str] = None


class ElectiveVoteRequest(BaseModel):
    course_id: str


class ElectiveVoteResponse(BaseModel):
    vote_id: str
    course_id: str
    course_code: Optional[str] = None
    course_name: Optional[str] = None
    created_at: str


class SurveyTextRequest(BaseModel):
    other_course_text: Optional[str] = Field(default=None, max_length=500)
    retake_text: Optional[str] = Field(default=None, max_length=2000)


class SurveyTextResponse(BaseModel):
    other_course_text: Optional[str] = None
    retake_text: Optional[str] = None


class CourseDemandItem(BaseModel):
    course_id: str
    course_code: str
    course_name: str
    study_program: str
    program_code: Optional[str] = None
    credits: int = 3
    semester: int = 1
    semester_fixed: bool = True
    total_votes: int = 0
    min_quorum: int = 15
    status: Literal["QUALIFIED", "UNQUALIFIED"]
    projected_classes: int = 0


class DemandAnalyticsResponse(BaseModel):
    period: PollingPeriodResponse
    total_students_voted: int
    items: List[CourseDemandItem] = Field(default_factory=list)


class AcademicPeriodResponse(BaseModel):
    academic_year: str
    term: Literal["ganjil", "genap", "pendek"]
    label: str
    term_label: str
    week_label: str
    start_date: date
    end_date: date
    first_week_monday: date
    semester_weeks: int
    semester_number: Optional[int] = None
    is_pre_krs: bool = False
    availability_term: Optional[Literal["ganjil", "genap"]] = None


class AcademicPeriodUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    term: Optional[Literal["ganjil", "genap"]] = None
    is_pre_krs: Optional[bool] = None


class StudentDashboardStats(BaseModel):
    type: Literal["student"] = "student"
    sks_completed: int
    sks_target: int = TOTAL_SKS_FOR_GRADUATION
    completion_percentage: float
    current_semester: int
    courses_planned: int
    sks_planned: int
    gpa: float
    ips: float = 0.0
    maks_sks_per_semester: int = MAX_SKS_PER_SEMESTER
    predicate: str


class AdminDashboardStats(BaseModel):
    type: Literal["admin"] = "admin"
    total_active_students: int
    total_lecturers: int
    total_courses: int
    total_study_programs: int
    system_status: str


class NotificationItemResponse(BaseModel):
    id: str
    title: str
    message: str
    type: Literal["warning", "deadline", "info", "success"] = "info"
    is_read: bool = False
    action_url: Optional[str] = None
    timestamp: str
    created_at: str


class NotificationListResponse(BaseModel):
    unread_count: int
    items: List[NotificationItemResponse]


class TimetableSelectionInput(BaseModel):
    course_code: str = Field(min_length=1, max_length=30)
    section_id: UUID


class TimetableSelectionResponse(BaseModel):
    course_code: str
    section_id: str
    section_code: str


class TimetableResponse(BaseModel):
    academic_period_id: Optional[str] = None
    selections: List[TimetableSelectionResponse] = Field(default_factory=list)
    updated_at: Optional[str] = None


# --- Penjadwalan lintas program studi (Papan Jadwal Bersama) ---


class RoomCreateRequest(BaseModel):
    room_code: str = Field(..., min_length=1, max_length=50)
    building: str = Field(..., min_length=1, max_length=50)
    floor: Optional[str] = Field(None, max_length=20)
    capacity: int = Field(..., ge=1, le=32767)
    owner_study_program_id: Optional[str] = None
    is_active: bool = True


class RoomUpdateRequest(BaseModel):
    room_code: Optional[str] = Field(None, min_length=1, max_length=50)
    building: Optional[str] = Field(None, min_length=1, max_length=50)
    floor: Optional[str] = Field(None, max_length=20)
    capacity: Optional[int] = Field(None, ge=1, le=32767)
    owner_study_program_id: Optional[str] = None
    is_active: Optional[bool] = None


class RoomResponse(BaseModel):
    room_code: str
    room_id: str
    building: str = "NANO"
    floor: Optional[str] = None
    capacity: int
    owner_study_program_id: Optional[str] = None
    is_active: bool = True


class RoomListResponse(BaseModel):
    data: List[RoomResponse] = Field(default_factory=list)
    meta: Dict[str, Any] = Field(default_factory=dict)


class PdbScheduleEntryInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    entry_id: Optional[UUID] = None
    course_id: UUID
    class_label: str = Field(default="A", min_length=1, max_length=30)
    day_of_week: int = Field(..., ge=1, le=5)
    start_hour: int = Field(..., ge=7, le=16)
    end_hour: int = Field(..., ge=8, le=17)
    room_name: str = Field(..., min_length=1, max_length=100)
    lecturer_id: Optional[UUID] = None
    notes: Optional[str] = Field(None, max_length=500)

    @model_validator(mode="after")
    def validate_hours(self) -> "PdbScheduleEntryInput":
        if self.end_hour <= self.start_hour:
            raise ValueError("end_hour harus lebih besar dari start_hour")
        return self


class PdbScheduleReplaceRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    entries: list[PdbScheduleEntryInput] = Field(default_factory=list, max_length=500)


class PdbScheduleEntryResponse(BaseModel):
    entry_id: str
    course_id: str
    course_code: str
    course_name: str
    course_scope: str
    class_label: str
    day_of_week: int
    day_name: str
    start_hour: int
    end_hour: int
    room_name: str
    lecturer_id: Optional[str] = None
    lecturer_name: Optional[str] = None
    notes: Optional[str] = None


class PdbCourseOption(BaseModel):
    course_id: str
    course_code: str
    course_name: str
    course_scope: str


class PdbLecturerOption(BaseModel):
    user_id: str
    full_name: str


class PdbScheduleMeta(BaseModel):
    total: int = 0
    conflict_count: int = 0
    conflicts: list[dict[str, Any]] = Field(default_factory=list)
    courses: list[PdbCourseOption] = Field(default_factory=list)
    lecturers: list[PdbLecturerOption] = Field(default_factory=list)
    auto_adjusted: bool = False


class PdbScheduleResponse(BaseModel):
    data: list[PdbScheduleEntryResponse] = Field(default_factory=list)
    meta: PdbScheduleMeta = Field(default_factory=PdbScheduleMeta)


class InstructorReferenceResponse(BaseModel):
    reference_id: str
    instructor_name: str
    instructor_role: str = "other"
    course_code: Optional[str] = None
    course_name: Optional[str] = None
    curriculum_course_id: Optional[str] = None
    study_program_id: Optional[str] = None
    study_program_code: Optional[str] = None
    study_program_name: Optional[str] = None
    user_id: Optional[str] = None
    is_mapped: bool = False
    lecturer_name: Optional[str] = None


class InstructorReferenceCreateRequest(BaseModel):
    curriculum_course_id: str
    instructor_name: str = Field(..., min_length=1, max_length=200)
    instructor_role: Literal["pjmk", "teaching_team", "lecturer", "other"] = "pjmk"
    user_id: Optional[str] = None


class InstructorReferenceUpdateRequest(BaseModel):
    instructor_name: Optional[str] = Field(None, min_length=1, max_length=200)
    instructor_role: Optional[
        Literal["pjmk", "teaching_team", "lecturer", "other"]
    ] = None
    curriculum_course_id: Optional[str] = None
    # Null eksplisit pada user_id memutus pemetaan; field lain diabaikan bila null.
    user_id: Optional[str] = None


class InstructorReferenceListResponse(BaseModel):
    data: List[InstructorReferenceResponse] = Field(default_factory=list)
    meta: Dict[str, Any] = Field(default_factory=dict)


class CurriculumCourseOption(BaseModel):
    curriculum_course_id: str
    course_code: str
    course_name: str
    course_id: str
    study_program_id: str


class CurriculumCourseListResponse(BaseModel):
    data: List[CurriculumCourseOption] = Field(default_factory=list)
    meta: Dict[str, Any] = Field(default_factory=dict)


class InstructorCandidateItem(BaseModel):
    user_id: str
    full_name: str
    email: str
    employee_number: Optional[str] = None
    study_program_id: Optional[str] = None
    study_program_code: Optional[str] = None
    is_active: bool = True


class InstructorCandidateListResponse(BaseModel):
    data: List[InstructorCandidateItem] = Field(default_factory=list)
    meta: Dict[str, Any] = Field(default_factory=dict)




class StudyProgramIdentity(BaseModel):
    study_program_id: str
    study_program_code: str = ""
    study_program_name: str = ""


class CurriculumContextItem(StudyProgramIdentity):
    curriculum_course_id: str
    curriculum_id: str
    course_code: str = ""
    course_name: str = ""
    pjmk_reference_id: Optional[str] = None


class UnassignedItem(BaseModel):
    class_section_id: str
    course_id: str = ""
    course_code: str = ""
    course_name: str = ""
    section_code: str = ""
    reason: str = ""
    reason_code: str = ""
    programs: List[StudyProgramIdentity] = Field(default_factory=list)
    eligible_curriculum_contexts: List[CurriculumContextItem] = Field(
        default_factory=list
    )
    action: Literal[
        "open_pjmk_form",
        "edit_pjmk",
        "open_assignment",
        "open_room_detail",
        "open_course_detail",
    ] = "open_course_detail"
    pjmk_reference_id: Optional[str] = None


class BoardClassProgram(StudyProgramIdentity):
    state: str = "draft"
    label: str = "Jadwal masih dalam proses"


class BoardClassItem(BaseModel):
    class_section_id: str
    section_code: str = ""
    course_code: str = ""
    course_name: str = ""
    credits: int = 0
    face_to_face_minutes: int = 0
    course_id: str = ""
    study_program_id: str = ""
    study_program_code: str = ""
    study_program_name: str = ""
    program_ids: List[str] = Field(default_factory=list)
    programs: List[BoardClassProgram] = Field(default_factory=list)
    day_of_week: int = 0
    start_hour: int = 0
    end_hour: int = 0
    room_id: Optional[str] = None
    room_code: Optional[str] = None
    lecturers: List[str] = Field(default_factory=list)
    assigned_lecturer_id: Optional[str] = None
    assigned_lecturer_name: Optional[str] = None
    assigned_curriculum_course_id: Optional[str] = None
    can_edit: bool = False
    read_only: bool = True
    is_manually_edited: bool = False
    state: str = "draft"
    is_stale: bool = False
    run_id: Optional[str] = None
    input_revision: int = 0

    @model_validator(mode="after")
    def derive_face_to_face_minutes(self) -> "BoardClassItem":
        if self.face_to_face_minutes == 0 and self.credits > 0:
            self.face_to_face_minutes = self.credits * 50
        return self


class BoardConflictItem(BaseModel):
    class_section_a_id: str
    class_section_b_id: str
    kind: Literal["lecturer", "room"]
    day_of_week: int
    start_hour: int
    end_hour: int
    object_id: Optional[str] = None
    object_name: str = ""
    object_label: str = ""
    class_section_a_label: str = ""
    class_section_b_label: str = ""
    day_name: str = ""
    label: str = ""


class BoardProgramStatus(StudyProgramIdentity):
    study_program_id: str
    study_program_code: str = ""
    study_program_name: str = ""
    state: str = "draft"
    label: str = "Jadwal masih dalam proses"
    finalized_at: Optional[str] = None
    is_stale: bool = False
    run_id: Optional[str] = None
    input_revision: int = 0


class BoardData(BaseModel):
    academic_period_id: str
    period_label: str = ""
    classes: List[BoardClassItem] = Field(default_factory=list)
    conflicts: List[BoardConflictItem] = Field(default_factory=list)
    programs: List[BoardProgramStatus] = Field(default_factory=list)
    unassigned: List[UnassignedItem] = Field(default_factory=list)


class BoardResponse(BaseModel):
    data: BoardData
    meta: Dict[str, Any] = Field(default_factory=dict)


class GenerateRequest(BaseModel):
    academic_period_id: Optional[str] = None
    mode: Literal["fill_empty", "regenerate", "full_reset"] = "fill_empty"
    study_program_id: Optional[str] = None
    confirm_full_reset: bool = False
    request_key: Optional[str] = Field(default=None, min_length=1, max_length=64)


class GenerateResponse(BaseModel):
    run_id: str
    assigned: int = 0
    unassigned: List[UnassignedItem] = Field(default_factory=list)
    conflicts: List[BoardConflictItem] = Field(default_factory=list)
    mode: str = "fill_empty"
    assigned_count: int = 0
    unassigned_count: int = 0
    conflict_count: int = 0
    input_revision: int = 0
    study_program_id: Optional[str] = None
    regenerated_count: int = 0
    preserved_final_count: int = 0
    preserved_manual_count: int = 0
    search_truncated: bool = False


class CourseQuotaUpdateRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    academic_period_id: Optional[str] = None
    class_count: int = Field(..., ge=1, le=3)
    capacity_per_class: int = Field(40, ge=1, le=100)
    reason: Optional[str] = None


class CourseQuotaResponse(BaseModel):
    curriculum_course_id: str
    study_program_id: str
    academic_period_id: str
    class_count: int
    capacity_per_class: int
    total_quota: int
    enrolled_count: int = 0
    created: bool = False


class ClassMoveRequest(BaseModel):
    day_of_week: int = Field(..., ge=1, le=5)
    start_hour: int = Field(..., ge=7, le=16)
    room_id: str = ""
    reason: str = Field(..., min_length=1, max_length=500)


class ClassMoveResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    class_: BoardClassItem = Field(..., alias="class")
    conflicts: List[BoardConflictItem] = Field(default_factory=list)


class FinalizeWarning(BaseModel):
    code: str
    message: str
    class_section_id: Optional[str] = None
    user_id: Optional[str] = None


class FinalizeClassCompleteness(BaseModel):
    total: int = 0
    scheduled: int = 0


class FinalizePreferenceCompleteness(BaseModel):
    expected: int = 0
    submitted: int = 0
    complete: int = 0
    missing_user_ids: List[str] = Field(default_factory=list)


class FinalizeCompleteness(BaseModel):
    classes: FinalizeClassCompleteness = Field(default_factory=FinalizeClassCompleteness)
    preferences: FinalizePreferenceCompleteness = Field(
        default_factory=FinalizePreferenceCompleteness
    )


class FinalizeResponse(BaseModel):
    study_program_id: str = ""
    state: str = "final"
    all_final: bool = False
    warnings: List[FinalizeWarning] = Field(default_factory=list)
    completeness: FinalizeCompleteness = Field(default_factory=FinalizeCompleteness)

class UnlockRequest(BaseModel):
    reason: str = Field(..., min_length=1, max_length=500)
    confirm: bool = False


class ConflictListResponse(BaseModel):
    data: List[BoardConflictItem] = Field(default_factory=list)
    meta: Dict[str, Any] = Field(default_factory=dict)


class EditLogEntry(BaseModel):
    id: str
    class_section_id: str
    changed_by: str
    changed_by_name: str
    reason: str
    before_state: Optional[Dict[str, Any]] = None
    after_state: Optional[Dict[str, Any]] = None
    created_at: str


class EditLogResponse(BaseModel):
    data: List[EditLogEntry] = Field(default_factory=list)
    meta: Dict[str, int] = Field(default_factory=dict)


class AssignmentDecisionRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    class_section_id: UUID
    user_id: UUID
    source: Literal["auto", "manual"]
    is_pinned: bool
    curriculum_course_id: UUID | None = None


class AssignmentBulkRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    decisions: list[AssignmentDecisionRequest] = Field(..., min_length=1, max_length=500)


class AssignmentResponse(BaseModel):
    assignment_id: str
    class_section_id: str
    academic_period_id: str
    curriculum_course_id: str | None
    user_id: str
    lecturer_name: str
    source: Literal["auto", "manual"]
    is_pinned: bool
    is_active: bool
    assigned_by: str
    assigned_at: str


class AssignmentCandidate(BaseModel):
    user_id: str
    lecturer_name: str
    position: int
    is_pjmk: bool
    curriculum_course_id: str


class AssignmentPoolItem(BaseModel):
    user_id: str
    lecturer_name: str
    position: int
    is_pjmk: bool
    curriculum_course_id: str


class AssignmentPreviewClass(BaseModel):
    class_section_id: str
    section_code: str
    curriculum_course_id: str
    can_edit: bool
    context_required: bool
    candidate: AssignmentCandidate | None
    existing_assignment: AssignmentResponse | None


class AssignmentPreviewGroup(BaseModel):
    curriculum_course_id: str
    study_program_id: str
    study_program_code: str
    study_program_name: str
    programs: list[StudyProgramIdentity]
    course_code: str
    course_name: str
    can_edit: bool
    pool: list[AssignmentPoolItem]
    classes: list[AssignmentPreviewClass]


class AssignmentPreviewMeta(BaseModel):
    academic_period_id: str
    input_revision: int


class AssignmentPreviewResponse(BaseModel):
    data: list[AssignmentPreviewGroup]
    meta: AssignmentPreviewMeta


class AssignmentBulkMeta(BaseModel):
    academic_period_id: str
    input_revision: int


class AssignmentBulkResponse(BaseModel):
    data: list[AssignmentResponse]
    meta: AssignmentBulkMeta


class AssignmentEnvelope(BaseModel):
    data: AssignmentResponse | None


class PreferenceSlotRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    day_of_week: int = Field(..., ge=1, le=5)
    start_time: time
    end_time: time
    kind: Literal["preferred", "unavailable"]

    @field_validator("start_time", "end_time")
    @classmethod
    def validate_whole_hour(cls, value: time) -> time:
        if value.tzinfo is not None or value.minute or value.second or value.microsecond:
            raise ValueError("Jam mulai dan selesai harus berupa jam penuh tanpa zona waktu")
        return value

    @model_validator(mode="after")
    def validate_range(self) -> "PreferenceSlotRequest":
        if not time(7) <= self.start_time < time(17):
            raise ValueError("Jam mulai harus antara 07:00 dan 17:00")
        if not time(7) < self.end_time <= time(17):
            raise ValueError("Jam selesai harus antara 07:00 dan 17:00")
        if self.end_time <= self.start_time:
            raise ValueError("Jam selesai harus setelah jam mulai")
        return self


class PreferenceReplaceRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    slots: list[PreferenceSlotRequest] = Field(default_factory=list)
    academic_period_id: UUID | None = None


class PreferenceItemResponse(BaseModel):
    day_of_week: int
    day_name: str
    start_time: time
    end_time: time
    kind: Literal["preferred", "unavailable"]


class PreferenceWarning(BaseModel):
    code: Literal["assigned_class_overlap"]
    message: str
    class_section_id: str
    course_code: str
    course_name: str
    section_code: str
    day_of_week: int
    day_name: str
    unavailable_start_time: time
    unavailable_end_time: time
    class_start_time: time
    class_end_time: time
    overlap_start_time: time
    overlap_end_time: time


class PreferenceCompleteness(BaseModel):
    filled: bool
    preferred_count: int
    unavailable_count: int


class PreferenceMeta(BaseModel):
    count: int
    status: Literal["empty", "filled"]
    preferred_count: int
    unavailable_count: int
    completeness: PreferenceCompleteness
    deadline: datetime | None
    warnings: list[PreferenceWarning]


class PreferenceListResponse(BaseModel):
    academic_period_id: str
    user_id: str
    data: list[PreferenceItemResponse]
    meta: PreferenceMeta


class PreferenceCopyRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    from_academic_period_id: UUID
    academic_period_id: UUID
    overwrite: bool = False


class PreferencePeriodResponse(BaseModel):
    academic_period_id: str
    academic_year_start: int
    semester_number: int | None
    term: str
    label: str
    start_date: date | None
    end_date: date | None
    is_active: bool
    is_current: bool


class PreferencePeriodListResponse(BaseModel):
    data: list[PreferencePeriodResponse]
    meta: dict[str, Any]


class PeriodSettingsRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    academic_period_id: UUID
    study_program_id: UUID | None = None
    preference_deadline: datetime | None = None
    course_management_deadline: datetime | None = None
    pjmk_deadline: datetime | None = None


class PeriodSettingsResponse(BaseModel):
    academic_period_id: str
    study_program_id: str | None
    study_program_code: str | None
    study_program_name: str | None
    preference_deadline: datetime | None
    course_management_deadline: datetime | None = None
    pjmk_deadline: datetime | None = None
    input_revision: int
    finalized_at: datetime | None
    updated_at: datetime | None


class PreferenceSummaryItem(BaseModel):
    user_id: str
    full_name: str
    study_program_id: str
    study_program_code: str
    study_program_name: str
    status: Literal["empty", "filled"]
    preferred_count: int
    unavailable_count: int
    deadline: datetime | None


class PreferenceSummaryResponse(BaseModel):
    data: list[PreferenceSummaryItem]
    meta: dict[str, int]


class AssignmentUpsertRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    academic_period_id: UUID
    user_id: UUID
    source: Literal["auto", "manual"] = "manual"
    is_pinned: bool = False
