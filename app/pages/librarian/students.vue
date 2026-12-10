<script setup lang="ts">
import StudentRestrictedInput from "~/components/shared/StudentRestrictedInput.vue";
import { studentProfileInputErrors, studentInputError } from "~/utils/student-input-rules";
import { sectionOptions, sectionFromSelection, validStudentSection, compactYearSection } from "~/utils/student-registration-format";
import AppRecordCard from "~/components/shared/AppRecordCard.vue";
import AppResponsiveDataView from "~/components/shared/AppResponsiveDataView.vue";
import AppStatusBadge from "~/components/shared/AppStatusBadge.vue";

import { appLogger } from "~/utils/app-logger";
import type { FormError, FormSubmitEvent, TableColumn } from "@nuxt/ui";
import type {
  StudentMember,
  StudentRegistrationInput,
  StudentStatus,
  StudentPortalCredentials,
  StudentPortalPasswordMode,
} from "~/composables/useLibraryMembers";
import StudentLibraryCard from "~/components/librarian/StudentLibraryCard.vue";
import StudentPhotoEditor from "~/components/librarian/StudentPhotoEditor.vue";
import type { CroppedStudentPhoto } from "~/types/studentPhoto";
import {
  LIBRARY_CARD_STATUSES,
  yearGradeLabel,
  type LibraryCardStatus,
} from "~/constants/studentPrograms";

definePageMeta({ layout: "librarian", title: "Students" });

const members = useLibraryMembers();
const selfRegistration = useStudentSelfRegistration();
const detailStudent = ref<StudentMember | null>(null);
const registrationDetails = ref<import("~/composables/useStudentSelfRegistration").StudentAccessRequest[]>([]);
const detailsLoading = ref(false);
const detailsError = ref("");
const detailsOpen = computed(() => detailStudent.value !== null);
const enrollmentConfirmed = ref(false);
const enrollmentSaving = ref(false);
let detailsSequence = 0;

const libraryOptions = useLibraryOptions();
const termManager = useMembershipTerm();
const auth = useAuth();
const toast = useToast();
const route = useRoute();
const isStudentDirectoryRoute = computed(() =>
  route.path.replace(/\/+$/, "") === "/librarian/students",
);
const cardPrintQueue =
  useLibraryCardPrintQueue();

const students = ref<StudentMember[]>([]);
const selectedStudents =
  ref<Record<string, StudentMember>>({});
const selectedStudent = ref<StudentMember | null>(null);
const search = ref(typeof route.query.studentNo === "string" ? route.query.studentNo : "");
const statusFilter = ref("All");
const membershipFilter = ref("All");
const educationalLevelFilter =
  ref("All");
const cardStatusFilter =
  ref("All");
const page = ref(1);
const pageSize = 10;
const loading = ref(true);
const preparingAllCards = ref(false);
const submitting = ref(false);
const registrationOpen = ref(false);
const registrationInitialized = ref(false);
const registrationFormRef = ref<{ clear: () => void } | null>(null);
const registrationLoading = ref(false);
const registrationStep = ref(0);
const registrationErrors = ref<FormError[]>([]);
const registrationSaveError = ref("");
const registrationHeading = ref<HTMLElement | null>(null);
const registrationSteps = [
  { label: "Student details", icon: "i-lucide-user-round" },
  { label: "Library card", icon: "i-lucide-id-card" },
  { label: "Membership & account", icon: "i-lucide-shield-check" },
];
const editOpen = ref(false);
type QuickCardStatus = "On Process" | "Printed" | "Released";
const quickCardStatuses: QuickCardStatus[] = ["On Process", "Printed", "Released"];
const cardStatusStudent = ref<StudentMember | null>(null);
const quickCardStatus = ref<QuickCardStatus>("On Process");
const cardStatusSaving = ref(false);
const cardStatusError = ref("");
const cardStatusOpen = computed(() => cardStatusStudent.value !== null);

const cardOpen = ref(false);
const portalCredentials =
  ref<StudentPortalCredentials | null>(
    null,
  );
const showTemporaryPassword =
  ref(false);
const portalPasswordConfirmation =
  ref("");
const showRegistrationPassword =
  ref(false);
const showRegistrationPasswordConfirmation =
  ref(false);

const registrationPhoto =
  ref<CroppedStudentPhoto | null>(
    null,
  );

const editPhoto =
  ref<CroppedStudentPhoto | null>(
    null,
  );

const removeExistingPhoto =
  ref(false);

const pagination = reactive({ page: 1, pageSize, pageCount: 1, total: 0 });

const today = new Date().toISOString().slice(0, 10);

const registrationForm = reactive<StudentRegistrationInput>({
  student: {
    studentNo: "",
    firstName: "",
    middleName: "",
    lastName: "",
    suffix: "",
    sex: "",
    educationalLevelCode: "",
    programCode: "",
    yearLevelCode: "",
    section: "",
    email: "",
    contactNo: "",
    address: "",
    libraryCardStatus:
      "On Process",
    libraryCardReleaseDate:
      "",
  },
  membership: {
    academicTermCode: "",
    academicYear: "",
    semester: "",
    issuedDate: today,
    expiryDate: "",
    enrollmentVerified: false,
    enrollmentReference: "",
    remarks: "",
  },
  portalAccount: {
    create: true,
    username: "",
    passwordMode: "Generated",
    temporaryPassword: "",
  },
});

const activeMembershipTerm = computed(() => termManager.term.value);

function syncRegistrationMembership() {
  const term = activeMembershipTerm.value;
  Object.assign(registrationForm.membership, {
    academicTermCode: term.academicTerm?.code
      ?? libraryOptions.currentAcademicTerm.value?.code
      ?? "",
    academicYear: term.academicYear,
    semester: term.semester,
    issuedDate: term.validFrom,
    expiryDate: term.validUntil,
  });
}

const suggestedPortalUsername = computed(() =>
  registrationForm.student.studentNo
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/[^a-z0-9._-]/g, "")
    .slice(0, 100),
);

const displayedPortalUsername = computed(() =>
  registrationForm.portalAccount.username
    ?.trim() ||
  suggestedPortalUsername.value ||
  "Generated from Student number",
);

function manualPasswordIssues(
  password: string,
  username: string,
  email: string,
  studentNo: string,
): string[] {
  const issues: string[] = [];

  if (password.length < 12) {
    issues.push(
      "Use at least 12 characters.",
    );
  }

  if (password.length > 128) {
    issues.push(
      "Use no more than 128 characters.",
    );
  }

  if (password !== password.trim()) {
    issues.push(
      "Remove spaces at the beginning or end.",
    );
  }

  if (!/[A-Z]/.test(password)) {
    issues.push(
      "Add at least one uppercase letter.",
    );
  }

  if (!/[a-z]/.test(password)) {
    issues.push(
      "Add at least one lowercase letter.",
    );
  }

  if (!/\d/.test(password)) {
    issues.push(
      "Add at least one number.",
    );
  }

  if (!/[^A-Za-z0-9\s]/.test(password)) {
    issues.push(
      "Add at least one symbol.",
    );
  }

  const loweredPassword =
    password.toLowerCase();
  const identifiers = [
    username,
    studentNo,
    email.split("@")[0] ?? "",
  ]
    .map((value) =>
      value
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]/g, ""),
    )
    .filter((value) =>
      value.length >= 4,
    );
  const comparablePassword =
    loweredPassword.replace(
      /[^a-z0-9]/g,
      "",
    );

  if (
    identifiers.some((identifier) =>
      comparablePassword.includes(
        identifier,
      ),
    )
  ) {
    issues.push(
      "Do not include the username, Student number, or email name.",
    );
  }

  return issues;
}

const manualPortalPasswordIssues =
  computed(() =>
    manualPasswordIssues(
      registrationForm.portalAccount
        .temporaryPassword ?? "",
      displayedPortalUsername.value,
      registrationForm.student.email ??
        "",
      registrationForm.student.studentNo,
    ),
  );

const manualPasswordChecks = computed(
  () => {
    const password =
      registrationForm.portalAccount
        .temporaryPassword ?? "";

    return [
      {
        label: "12 to 128 characters",
        met:
          password.length >= 12 &&
          password.length <= 128,
      },
      {
        label:
          "Uppercase and lowercase letters",
        met:
          /[A-Z]/.test(password) &&
          /[a-z]/.test(password),
      },
      {
        label: "At least one number",
        met: /\d/.test(password),
      },
      {
        label: "At least one symbol",
        met:
          /[^A-Za-z0-9\s]/.test(
            password,
          ),
      },
      {
        label:
          "Does not contain account identifiers",
        met:
          password.length > 0 &&
          !manualPortalPasswordIssues.value.some(
            (issue) =>
              issue.startsWith(
                "Do not include",
              ),
          ),
      },
    ];
  },
);

function setPortalPasswordMode(
  mode: StudentPortalPasswordMode,
) {
  registrationForm.portalAccount.passwordMode =
    mode;

  if (mode === "Generated") {
    registrationForm.portalAccount.temporaryPassword =
      "";
    portalPasswordConfirmation.value =
      "";
    showRegistrationPassword.value =
      false;
    showRegistrationPasswordConfirmation.value =
      false;
  }
}

watch(
  () =>
    registrationForm.portalAccount.create,
  (createAccount) => {
    if (!createAccount) {
      setPortalPasswordMode(
        "Generated",
      );
    }
  },
);

const editForm = reactive({
  firstName: "",
  middleName: "",
  lastName: "",
  suffix: "",
  sex: "",
  educationalLevelCode: "",
  programCode: "",
  yearLevelCode: "",
  section: "",
  email: "",
  contactNo: "",
  address: "",
  libraryCardStatus:
    "On Process" as LibraryCardStatus,
  libraryCardReleaseDate:
    "",
  status: "Active" as StudentStatus,
});

const editOriginalEducationCodes = ref({
  educationalLevelCode: "",
  programCode: "",
  yearLevelCode: "",
});

const selectedRegistrationLevel = computed(() =>
  libraryOptions.educationalLevels.value.find(
    (item) => item.value === registrationForm.student.educationalLevelCode,
  ) ?? null,
);
const selectedRegistrationProgram = computed(() =>
  libraryOptions.studentPrograms.value.find(
    (item) => item.value === registrationForm.student.programCode,
  ) ?? null,
);
const selectedRegistrationYearLevel = computed(() =>
  libraryOptions.yearLevelsForEducationalLevel(
    registrationForm.student.educationalLevelCode, registrationForm.student.programCode,
  ).find((item) => item.value === registrationForm.student.yearLevelCode) ?? null,
);

const selectedEditLevel = computed(() =>
  libraryOptions.educationalLevels.value.find(
    (item) => item.value === editForm.educationalLevelCode,
  ) ?? null,
);

const registrationPreviewStudent =
  computed<StudentMember>(() => ({
    documentId:
      "new-student-preview",
    studentNo:
      registrationForm.student.studentNo ||
      "STUDENT NO.",
    libraryCardNo:
      "GENERATED AFTER REGISTRATION",
    barcode:
      "GENERATED-AFTER-REGISTRATION",
    firstName:
      registrationForm.student.firstName ||
      "FIRST NAME",
    middleName:
      registrationForm.student.middleName ||
      "",
    lastName:
      registrationForm.student.lastName ||
      "LAST NAME",
    suffix:
      registrationForm.student.suffix ||
      "",
    fullName: [
      registrationForm.student.lastName ||
        "LAST NAME",
      registrationForm.student.firstName ||
        "FIRST NAME",
      registrationForm.student.middleName ||
        "",
      registrationForm.student.suffix ||
        "",
    ]
      .filter(Boolean)
      .join(" "),
    sex:
      (registrationForm.student.sex as
        | "Male"
        | "Female"
        | null) ||
      null,
    educationalLevel:
      selectedRegistrationLevel.value?.label ??
      "EDUCATIONAL LEVEL",
    course:
      selectedRegistrationProgram.value?.label ??
      "COURSE / PROGRAM",
    yearLevel:
      (selectedRegistrationYearLevel.value
        ? Number(selectedRegistrationYearLevel.value.value)
        : null),
    section:
      registrationForm.student.section ||
      "",
    email:
      registrationForm.student.email ||
      "",
    contactNo:
      registrationForm.student.contactNo ||
      "",
    address:
      registrationForm.student.address ||
      "",
    photoUrl:
      registrationPhoto.value
        ?.previewUrl ??
      null,
    libraryCardStatus:
      registrationForm.student
        .libraryCardStatus ??
      "On Process",
    libraryCardReleaseDate:
      registrationForm.student
        .libraryCardReleaseDate ||
      null,
    status: "Active",
    membership: null,
  }));

const columns: TableColumn<StudentMember>[] = [
  { id: "select", header: "" },
  { id: "student", header: "Student" },
  { id: "card", header: "Library Card" },
  { id: "membership", header: "Current Membership" },
  { accessorKey: "status", header: "Profile" },
  { id: "actions", header: "Actions" },
];

function studentSelectionKey(
  student: StudentMember,
): string {
  return (
    student.documentId ||
    student.libraryCardNo ||
    student.studentNo
  );
}

const selectedStudentList = computed(
  () => Object.values(selectedStudents.value),
);

function isStudentSelected(
  student: StudentMember,
): boolean {
  return Boolean(
    selectedStudents.value[
      studentSelectionKey(student)
    ],
  );
}

function setStudentSelected(
  student: StudentMember,
  selected: boolean,
) {
  const key = studentSelectionKey(student);
  const next = {
    ...selectedStudents.value,
  };

  if (selected) {
    next[key] = student;
  } else {
    delete next[key];
  }

  selectedStudents.value = next;
}

const allShownSelected = computed({
  get: () =>
    students.value.length > 0 &&
    students.value.every(
      isStudentSelected,
    ),
  set: (selected: boolean) => {
    const next = {
      ...selectedStudents.value,
    };

    for (const student of students.value) {
      const key = studentSelectionKey(student);

      if (selected) {
        next[key] = student;
      } else {
        delete next[key];
      }
    }

    selectedStudents.value = next;
  },
});

function clearStudentSelection() {
  selectedStudents.value = {};
}

const statusItems = ["All", "Active", "Inactive", "Suspended", "Graduated", "Dropped"];
const memberStatusItems = ["All", "Active", "Expired", "Suspended", "Cancelled"];
const sexItems = ["Male", "Female"];

const educationalLevelItems = computed(() => [
  "All",
  ...libraryOptions.educationalLevels.value.map((item) => item.label),
]);

const cardStatusItems = [
  "All",
  ...LIBRARY_CARD_STATUSES,
];

const registrationEducationalLevelItems = computed(() =>
  libraryOptions.educationalLevels.value,
);

const registrationProgramItems = computed(() =>
  libraryOptions.programsForEducationalLevel(
    registrationForm.student.educationalLevelCode,
  ),
);

const editProgramItems = computed(() => {
  const active = libraryOptions.programsForEducationalLevel(editForm.educationalLevelCode);
  const preserveHistorical =
    editForm.educationalLevelCode === editOriginalEducationCodes.value.educationalLevelCode &&
    editForm.programCode === editOriginalEducationCodes.value.programCode;
  return preserveHistorical
    ? libraryOptions.withHistoricalValue(active, editForm.programCode)
    : active;
});

const registrationYearItems = computed(() =>
  libraryOptions.yearLevelsForEducationalLevel(
    registrationForm.student.educationalLevelCode, registrationForm.student.programCode,
  ),
);

const editYearItems = computed(() => {
  const active = libraryOptions.yearLevelsForEducationalLevel(editForm.educationalLevelCode, editForm.programCode);
  const preserveHistorical =
    editForm.educationalLevelCode === editOriginalEducationCodes.value.educationalLevelCode &&
    editForm.programCode === editOriginalEducationCodes.value.programCode &&
    editForm.yearLevelCode === editOriginalEducationCodes.value.yearLevelCode;
  return preserveHistorical
    ? libraryOptions.withHistoricalValue(active, editForm.yearLevelCode)
    : active;
});

const referenceChoicesReady = computed(() =>
  libraryOptions.operationalLoaded.value &&
  registrationEducationalLevelItems.value.length > 0,
);


function membershipColor(value?: string | null) {
  if (value === "Active") return "success";
  if (value === "Suspended") return "warning";
  return "error";
}


const editSectionOptions = computed(() => {
  const historical = selectedStudent.value?.section;
  return historical && !validStudentSection(historical)
    ? [...sectionOptions, { label: `${historical} (existing)`, value: historical }]
    : sectionOptions;
});

function updateEditSection(value: unknown) {
  const historical = selectedStudent.value?.section;
  editForm.section = value === historical
    ? String(value ?? "")
    : sectionFromSelection(value);
}

function cardStatusColor(
  value: LibraryCardStatus,
) {
  if (value === "Released") {
    return "success";
  }

  if (
    value === "Printed" ||
    value === "On Process"
  ) {
    return "info";
  }

  if (
    value === "Replacement" ||
    value === "Duplicated"
  ) {
    return "warning";
  }

  return "neutral";
}

function validate(state: StudentRegistrationInput): FormError[] {
  const errors: FormError[] = studentProfileInputErrors({ ...state.student });
  for (const [name, kind, label, value] of [
    ["membership.enrollmentReference", "reference", "Enrollment reference", state.membership.enrollmentReference],
    ["membership.remarks", "remarks", "Remarks", state.membership.remarks],
    ["portalAccount.username", "username", "Portal username", state.portalAccount.create ? state.portalAccount.username : ""],
  ] as const) {
    const message = studentInputError(kind, value, label);
    if (message) errors.push({ name, message });
  }
  if (state.student.sex && !sexItems.includes(state.student.sex)) errors.push({ name: "student.sex", message: "Select a valid sex option." });
  if (!state.student.educationalLevelCode) errors.push({ name: "student.educationalLevelCode", message: "Select the Student educational level." });
  if (!state.student.programCode.trim()) errors.push({ name: "student.programCode", message: "Select a program for the chosen educational level." });
  if (!state.student.yearLevelCode) errors.push({ name: "student.yearLevelCode", message: "Select the Student year or grade level." });
  if (state.student.educationalLevelCode && !registrationEducationalLevelItems.value.some(item => item.value === state.student.educationalLevelCode)) errors.push({ name: "student.educationalLevelCode", message: "Select an available educational level." });
  if (state.student.programCode && !registrationProgramItems.value.some(item => item.value === state.student.programCode)) errors.push({ name: "student.programCode", message: "Select an available program." });
  if (state.student.yearLevelCode && !registrationYearItems.value.some(item => item.value === state.student.yearLevelCode)) errors.push({ name: "student.yearLevelCode", message: "Select an available year or grade level." });
  if (!validStudentSection(state.student.section)) errors.push({ name: "student.section", message: "Select one section letter (A–Z)." });
  if (!state.student.libraryCardStatus) errors.push({ name: "student.libraryCardStatus", message: "Select the Library Card processing status." });
  if (!registrationPhoto.value) errors.push({ name: "student.photo", message: "Upload and crop the Student photo for the Library Card." });
  if (activeMembershipTerm.value.status !== "Open" || !activeMembershipTerm.value.registrationOpen) {
    errors.push({
      name: "membership.term",
      message: "Student registration is closed for the current academic term.",
    });
  }
  if (!activeMembershipTerm.value.validFrom || !activeMembershipTerm.value.validUntil) {
    errors.push({
      name: "membership.term",
      message: "Configure the academic term and membership validity before registration.",
    });
  }
  if (!state.membership.enrollmentVerified) errors.push({ name: "membership.enrollmentVerified", message: "Verify the enrollment document." });
  if (state.portalAccount.create) {
    if (!state.student.email?.trim()) {
      errors.push({
        name: "student.email",
        message:
          "A valid email address is required to create the Student Portal account.",
      });
    }

    const username =
      state.portalAccount.username?.trim() ||
      state.student.studentNo
        .trim()
        .toLowerCase()
        .replace(/\s+/g, "")
        .replace(/[^a-z0-9._-]/g, "");

    if (username.length < 3) {
      errors.push({
        name: "portalAccount.username",
        message:
          "Portal username must contain at least 3 valid characters.",
      });
    }

    if (
      state.portalAccount.passwordMode ===
      "Manual"
    ) {
      const password =
        state.portalAccount
          .temporaryPassword ?? "";
      const passwordIssues =
        manualPasswordIssues(
          password,
          username,
          state.student.email ?? "",
          state.student.studentNo,
        );

      if (passwordIssues.length) {
        errors.push({
          name:
            "portalAccount.temporaryPassword",
          message:
            passwordIssues[0] ??
            "Enter a secure temporary password.",
        });
      }

      if (
        password !==
        portalPasswordConfirmation.value
      ) {
        errors.push({
          name:
            "portalAccount.confirmTemporaryPassword",
          message:
            "The password confirmation does not match.",
        });
      }
    }
  }
  return errors;
}

function errorStep(name: string | undefined): number {
  if (name?.startsWith("membership.") || name?.startsWith("portalAccount.") || name === "student.email") return 2;
  if (name === "student.photo" || name?.startsWith("student.libraryCard")) return 1;
  return 0;
}

async function showRegistrationStep(step: number) {
  registrationStep.value = Math.max(0, Math.min(registrationSteps.length - 1, step));
  await nextTick();
  registrationHeading.value?.focus();
  registrationHeading.value?.scrollIntoView({ block: "nearest" });
}

async function nextRegistrationStep() {
  if (submitting.value || registrationStep.value >= registrationSteps.length - 1) return;
  const errors = validate(registrationForm).filter(error => errorStep(error.name) === registrationStep.value);
  registrationErrors.value = errors;
  if (!errors.length) {
    registrationFormRef.value?.clear();
    await showRegistrationStep(registrationStep.value + 1);
  }
  else registrationHeading.value?.focus();
}

async function previousRegistrationStep() {
  if (submitting.value || registrationStep.value === 0) return;
  registrationErrors.value = [];
  registrationFormRef.value?.clear();
  await showRegistrationStep(registrationStep.value - 1);
}

async function handleRegistrationError() {
  if (registrationStep.value < registrationSteps.length - 1) {
    await nextRegistrationStep();
    return;
  }
  const errors = validate(registrationForm);
  registrationErrors.value = errors;
  if (errors.length) await showRegistrationStep(Math.min(...errors.map(error => errorStep(error.name))));
}

function showDirectory() {
  if (!submitting.value && !registrationLoading.value) registrationOpen.value = false;
}

function resetDirectoryFilters() {
  search.value = "";
  statusFilter.value = "All";
  membershipFilter.value = "All";
  educationalLevelFilter.value = "All";
  cardStatusFilter.value = "All";
}

let latestStudentRequest = 0;
async function loadStudents() {
  const request = ++latestStudentRequest;
  loading.value = true;
  try {
    const response = await members.listStudents({
      search: search.value.trim(),
      status: statusFilter.value,
      membershipStatus: membershipFilter.value,
      educationalLevel:
        educationalLevelFilter.value,
      libraryCardStatus:
        cardStatusFilter.value,
      page: page.value,
      pageSize,
    });
    if (request !== latestStudentRequest) return;
    students.value = response.data;

    const refreshedSelection = {
      ...selectedStudents.value,
    };

    for (const student of response.data) {
      const key = studentSelectionKey(student);

      if (refreshedSelection[key]) {
        refreshedSelection[key] = student;
      }
    }

    selectedStudents.value =
      refreshedSelection;

    Object.assign(pagination, response.meta.pagination);
    const editId = typeof route.query.edit === "string" ? route.query.edit : "";
    const target = editId ? response.data.find(student => student.documentId === editId) : undefined;
    if (target && !editOpen.value) {
      openEdit(target);
      const { edit: _edit, ...query } = route.query;
      await navigateTo({ path: route.path, query }, { replace: true });
    }
  } catch (error) {
    if (request !== latestStudentRequest) return;
    toast.add({
      title: "Unable to load students",
      description: auth.getErrorMessage(error),
      color: "error",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    if (request === latestStudentRequest) loading.value = false;
  }
}


function releasePhotoSelection(
  photo:
    CroppedStudentPhoto | null,
) {
  if (
    photo?.previewUrl.startsWith(
      "blob:",
    )
  ) {
    URL.revokeObjectURL(
      photo.previewUrl,
    );
  }
}

function resetRegistration() {
  registrationStep.value = 0;
  registrationSaveError.value = "";
  registrationErrors.value = [];
  registrationFormRef.value?.clear();
  Object.assign(registrationForm.student, {
    studentNo: "",
    firstName: "",
    middleName: "",
    lastName: "",
    suffix: "",
    sex: "",
    educationalLevelCode: "",
    programCode: "",
    yearLevelCode: "",
    section: "",
    email: "",
    contactNo: "",
    address: "",
    libraryCardStatus:
      "On Process",
    libraryCardReleaseDate:
      "",
  });
  Object.assign(registrationForm.membership, {
    academicTermCode: activeMembershipTerm.value.academicTerm?.code
      ?? libraryOptions.currentAcademicTerm.value?.code
      ?? "",
    academicYear: activeMembershipTerm.value.academicYear,
    semester: activeMembershipTerm.value.semester,
    issuedDate: activeMembershipTerm.value.validFrom,
    expiryDate: activeMembershipTerm.value.validUntil,
    enrollmentVerified: false,
    enrollmentReference: "",
    remarks: "",
  });
  Object.assign(registrationForm.portalAccount, {
    create: true,
    username: "",
    passwordMode: "Generated",
    temporaryPassword: "",
  });
  portalPasswordConfirmation.value =
    "";
  showRegistrationPassword.value =
    false;
  showRegistrationPasswordConfirmation.value =
    false;

  releasePhotoSelection(
    registrationPhoto.value,
  );
  registrationPhoto.value =
    null;
}

async function copyPortalCredentials() {
  if (!portalCredentials.value) {
    return;
  }

  const credentials = [
    "SNCBT Student Portal",
    `Username: ${portalCredentials.value.username}`,
    `Email: ${portalCredentials.value.email}`,
    `Temporary password: ${portalCredentials.value.temporaryPassword}`,
    "Sign in and change this temporary password immediately.",
  ].join("\n");

  try {
    await navigator.clipboard.writeText(
      credentials,
    );
    toast.add({
      title: "Credentials copied",
      description:
        "The one-time Student Portal credentials were copied to the clipboard.",
      color: "success",
      icon: "i-lucide-copy-check",
    });
  } catch {
    toast.add({
      title: "Unable to copy credentials",
      description:
        "Copy the username and temporary password manually.",
      color: "warning",
      icon: "i-lucide-triangle-alert",
    });
  }
}

function closeCardPreview() {
  cardOpen.value = false;
  portalCredentials.value = null;
  showTemporaryPassword.value = false;
  if (registrationOpen.value) void showRegistrationStep(registrationStep.value);
}

async function registerStudent(_event: FormSubmitEvent<StudentRegistrationInput>) {
  if (submitting.value) return;
  if (registrationStep.value < registrationSteps.length - 1) {
    await nextRegistrationStep();
    return;
  }
  registrationErrors.value = [];
  registrationSaveError.value = "";
  if (
    activeMembershipTerm.value.status !== "Open" ||
    !activeMembershipTerm.value.registrationOpen
  ) {
    toast.add({
      title: "Student registration is closed",
      description: "Open an academic membership term before registering a Student.",
      color: "warning",
      icon: "i-lucide-calendar-x-2",
    });
    return;
  }

  if (!referenceChoicesReady.value) {
    toast.add({
      title: "Student choices are unavailable",
      description: "Load the Student program and year choices before registering.",
      color: "warning",
      icon: "i-lucide-refresh-cw",
    });
    return;
  }

  syncRegistrationMembership();
  const errors = validate(registrationForm);
  if (errors.length) {
    registrationErrors.value = errors;
    await showRegistrationStep(Math.min(...errors.map(error => errorStep(error.name))));
    return;
  }

  if (!registrationPhoto.value) {
    toast.add({
      title: "Student photo required",
      description:
        "Choose a photo and complete the 1:1 crop before registering the Student.",
      color: "error",
      icon: "i-lucide-image-off",
    });
    return;
  }

  submitting.value = true;

  try {
    const uploadedPhoto =
      await members.uploadStudentPhoto(
        registrationPhoto.value.file,
        registrationForm.student.studentNo,
      );

    const response =
      await members.registerStudent({
        student: {
          ...registrationForm.student,
          photoId:
            uploadedPhoto.id,
        },
        membership: {
          ...registrationForm.membership,
        },
        portalAccount: {
          ...registrationForm.portalAccount,
          username:
            registrationForm.portalAccount.username
              ?.trim() ||
            suggestedPortalUsername.value,
        },
      });

    selectedStudent.value =
      response.data.student;
    portalCredentials.value =
      response.data.portalAccount;
    showTemporaryPassword.value =
      false;

    cardPrintQueue.setPrintQueue(
      [
        response.data.student,
      ],
      route.fullPath,
    );

    cardOpen.value = true;
    toast.add({
      title: "Student registered",
      description: response.data.portalAccount
        ? `${response.data.student.fullName} now has an active Library Card and a linked Student Portal account.`
        : `${response.data.student.fullName} now has an active Library Card that is ready for preview, download, or printing.`,
      color: "success",
      icon: "i-lucide-circle-check",
    });
    resetRegistration();
    await loadStudents();
  } catch (error) {
    registrationSaveError.value = auth.getErrorMessage(error);
    toast.add({ title: "Registration failed", description: registrationSaveError.value, color: "error", icon: "i-lucide-circle-alert" });
  } finally {
    submitting.value = false;
  }
}

function openCard(student: StudentMember) {
  portalCredentials.value = null;
  showTemporaryPassword.value = false;
  selectedStudent.value = student;
  cardOpen.value = true;
}

function openEdit(student: StudentMember) {
  selectedStudent.value = student;

  const educationalLevelCode =
    student.educationalLevel || student.education?.level?.name || student.education?.level?.code || "";
  const programCode =
    student.course || student.education?.program?.name || student.education?.program?.code || "";
  const yearLevelCode =
    student.yearLevel === null || student.yearLevel === undefined
      ? (student.education?.yearLevel?.code ?? "")
      : String(student.yearLevel);

  Object.assign(editForm, {
    firstName: student.firstName,
    middleName: student.middleName,
    lastName: student.lastName,
    suffix: student.suffix,
    sex: student.sex ?? "",
    educationalLevelCode,
    programCode,
    yearLevelCode,
    section: student.section,
    email: student.email,
    contactNo: student.contactNo,
    address: student.address,
    libraryCardStatus:
      student.libraryCardStatus,
    libraryCardReleaseDate:
      student.libraryCardReleaseDate ??
      "",
    status: student.status,
  });


  editOriginalEducationCodes.value = {
    educationalLevelCode: editForm.educationalLevelCode,
    programCode: editForm.programCode,
    yearLevelCode: editForm.yearLevelCode,
  };

  releasePhotoSelection(
    editPhoto.value,
  );
  editPhoto.value = null;
  removeExistingPhoto.value =
    false;
  editOpen.value = true;
}

async function saveStudent() {
  if (!selectedStudent.value) {
    return;
  }

  const previous = selectedStudent.value;
  const changed = new Set(Object.keys(editForm).filter(key => key in previous && String((editForm as Record<string, unknown>)[key] ?? "") !== String((previous as unknown as Record<string, unknown>)[key] ?? "")));
  const fieldErrors = studentProfileInputErrors({ ...editForm }, "").filter(error => changed.has(error.name));
  if (fieldErrors.length) {
    toast.add({ title: "Check student information", description: fieldErrors[0]?.message, color: "warning" });
    return;
  }
  submitting.value = true;

  try {
    let photoId:
      number | undefined;

    if (editPhoto.value) {
      const uploadedPhoto =
        await members.uploadStudentPhoto(
          editPhoto.value.file,
          selectedStudent.value.studentNo,
        );

      photoId =
        uploadedPhoto.id;
    }

    const photoWasRemoved =
      removeExistingPhoto.value &&
      !photoId;

    const educationChanged =
      editForm.educationalLevelCode !== editOriginalEducationCodes.value.educationalLevelCode ||
      editForm.programCode !== editOriginalEducationCodes.value.programCode ||
      editForm.yearLevelCode !== editOriginalEducationCodes.value.yearLevelCode;

    if (
      educationChanged &&
      (!editForm.educationalLevelCode || !editForm.programCode || !editForm.yearLevelCode)
    ) {
      toast.add({
        title: "Complete the Student education details",
        description: "Select the educational level, program, and year or grade before saving.",
        color: "warning",
        icon: "i-lucide-triangle-alert",
      });
      return;
    }

    const {
      educationalLevelCode,
      programCode,
      yearLevelCode,
      ...profileFields
    } = editForm;

    const response =
      await members.updateStudent(
        selectedStudent.value.documentId,
        {
          ...profileFields,
          ...(educationChanged
            ? { educationalLevelCode, programCode, yearLevelCode }
            : {}),
          ...(photoId
            ? {
                photoId,
              }
            : {}),
          ...(photoWasRemoved
            ? {
                removePhoto: true,
              }
            : {}),
        },
      );

    selectedStudent.value =
      response.data;
    editOpen.value = false;

    releasePhotoSelection(
      editPhoto.value,
    );
    editPhoto.value = null;
    removeExistingPhoto.value =
      false;

    toast.add({
      title: "Student updated",
      description:
        photoId
          ? "The Student profile and Library Card photo were updated."
          : photoWasRemoved
            ? "The Student profile was updated and the photo was removed."
            : "The Student profile was saved.",
      color: "success",
      icon: "i-lucide-save",
    });

    await loadStudents();
  } catch (error) {
    toast.add({
      title: "Update failed",
      description:
        auth.getErrorMessage(error),
      color: "error",
      icon:
        "i-lucide-circle-alert",
    });
  } finally {
    submitting.value = false;
  }
}

async function renew(student: StudentMember) {
  await navigateTo({ path: "/librarian/memberships", query: { barcode: student.barcode } });
}

function canQuickUpdateCard(student: StudentMember): boolean {
  return Boolean(student.documentId && student.libraryCardNo) &&
    (student.libraryCardStatus === "None" || quickCardStatuses.some(status => status === student.libraryCardStatus));
}

function openCardStatus(student: StudentMember) {
  if (!canQuickUpdateCard(student) || cardStatusSaving.value || submitting.value) return;
  cardStatusStudent.value = student;
  quickCardStatus.value = quickCardStatuses.find(status => status === student.libraryCardStatus) ?? "On Process";
  cardStatusError.value = "";
}

function closeCardStatus(open: boolean) {
  if (!open && !cardStatusSaving.value) cardStatusStudent.value = null;
}

async function saveCardStatus() {
  const student = cardStatusStudent.value;
  const target = quickCardStatus.value;
  if (!student || cardStatusSaving.value || !canQuickUpdateCard(student) || target === student.libraryCardStatus) return;
  cardStatusSaving.value = true;
  cardStatusError.value = "";
  try {
    const { data: updated } = await members.updateStudent(student.documentId, {
      libraryCardStatus: target,
      expectedLibraryCardStatus: student.libraryCardStatus,
      expectedLibraryCardReleaseDate: student.libraryCardReleaseDate ?? null,
    });
    // Update visible rows and selected cards immediately, then refresh the active filter.
    students.value = students.value.map(row => row.documentId === updated.documentId ? updated : row);
    const key = studentSelectionKey(updated);
    if (selectedStudents.value[key]) selectedStudents.value = { ...selectedStudents.value, [key]: updated };
    if (selectedStudent.value?.documentId === updated.documentId) selectedStudent.value = updated;
    try {
      cardPrintQueue.restorePrintQueue();
      cardPrintQueue.replaceQueuedStudent(updated);
    } catch (error) {
      appLogger.warn("Unable to refresh the saved print queue.", error);
    }
    cardStatusStudent.value = null;
    toast.add({ title: "Library card status updated", description: `${updated.fullName}: ${updated.libraryCardStatus}.`, color: "success", icon: "i-lucide-check-circle" });
    await loadStudents();
    if (students.value.length === 0 && page.value > 1 && pagination.pageCount < page.value) {
      page.value = Math.max(1, pagination.pageCount);
      // The existing page watcher reloads the corrected page.
    }
  } catch (error) {
    cardStatusError.value = auth.getErrorMessage(error);
    await loadStudents();
  } finally {
    cardStatusSaving.value = false;
  }
}

async function openStudentDetails(student: StudentMember) {
  const sequence = ++detailsSequence;
  detailStudent.value = student;
  registrationDetails.value = [];
  detailsError.value = "";
  enrollmentConfirmed.value = false;
  detailsLoading.value = true;
  try {
    const result = await selfRegistration.listRequests({ type: "Registration", studentDocumentId: student.documentId, pageSize: 10 });
    if (sequence !== detailsSequence) return;
    registrationDetails.value = result.data.filter(record => record.student?.documentId === student.documentId);
  } catch (error) {
    if (sequence === detailsSequence) detailsError.value = selfRegistration.errorMessage(error);
  } finally { if (sequence === detailsSequence) detailsLoading.value = false; }
}
function closeStudentDetails(open: boolean) {
  if (!open && !enrollmentSaving.value) { detailsSequence++; detailStudent.value = null; }
}
async function confirmEnrollment() {
  const student = detailStudent.value;
  const membership = student?.membership;
  if (!student || !membership || student.status !== "Active" || membership.storedStatus !== "Active" || membership.enrollmentVerified || !enrollmentConfirmed.value || enrollmentSaving.value) return;
  enrollmentSaving.value = true;
  detailsError.value = "";
  try {
    const result = await members.renewMembership({ barcode: student.barcode, academicYear: membership.academicYear, semester: membership.semester,
      issuedDate: membership.issuedDate, expiryDate: membership.expiryDate, enrollmentVerified: true, enrollmentReference: membership.enrollmentReference ?? undefined,
      verifyEnrollmentOnly: true, studentDocumentId: student.documentId, membershipDocumentId: membership.documentId });
    detailStudent.value = result.data.student;
    enrollmentConfirmed.value = false;
    toast.add({ title: "Enrollment verified", color: "success" });
    await loadStudents();
  } catch (error) { detailsError.value = auth.getErrorMessage(error); }
  finally { enrollmentSaving.value = false; }
}

function studentRowActions(student: StudentMember) {
  return [
    [
      { label: "View student", icon: "i-lucide-user-round", onSelect: () => { void openStudentDetails(student); } },
      { label: "Student record", icon: "i-lucide-notebook-tabs", to: `/librarian/students/${encodeURIComponent(student.documentId)}/record` },
      { label: "View library card", icon: "i-lucide-id-card", onSelect: () => openCard(student) },
      { label: "Print library card", icon: "i-lucide-printer", disabled: !canPrintLibraryCard(student), onSelect: () => { void printStudentCard(student); } },
      { label: "Update library card status", icon: "i-lucide-id-card", disabled: !canQuickUpdateCard(student) || cardStatusSaving.value, onSelect: () => openCardStatus(student) },
    ],
    [
      { label: "Renew membership", icon: "i-lucide-rotate-cw", onSelect: () => { void renew(student); } },
      { label: "Edit profile", icon: "i-lucide-pencil", onSelect: () => openEdit(student) },
    ],
  ];
}

function canPrintLibraryCard(student: StudentMember): boolean {
  return student.libraryCardStatus !== "Replacement";
}

async function openCardPrintPreview(
  sourceStudents: StudentMember[],
) {
  if (sourceStudents.length === 0) {
    toast.add({
      title: "No Library Cards selected",
      description:
        "Select at least one Student before opening the print preview.",
      color: "warning",
      icon: "i-lucide-printer",
    });

    return;
  }

  const blockedStudents = sourceStudents.filter(
    (student) => !canPrintLibraryCard(student),
  );
  const printableStudents = sourceStudents.filter(canPrintLibraryCard);

  if (blockedStudents.length > 0) {
    toast.add({
      title: "Replacement payment required",
      description: `${blockedStudents.length} Library Card${blockedStudents.length === 1 ? " is" : "s are"} awaiting cashier OR verification and cannot be printed yet.`,
      color: "warning",
      icon: "i-lucide-receipt-text",
    });
  }

  if (printableStudents.length === 0) {
    return;
  }

  const orderedStudents = [
    ...printableStudents,
  ].sort((left, right) => {
    const nameOrder =
      left.fullName.localeCompare(
        right.fullName,
        undefined,
        { sensitivity: "base" },
      );

    return (
      nameOrder ||
      left.studentNo.localeCompare(
        right.studentNo,
        undefined,
        { numeric: true },
      )
    );
  });

  cardPrintQueue.setPrintQueue(
    orderedStudents,
    route.fullPath,
  );

  cardOpen.value = false;

  await navigateTo(
    "/librarian/library-card-print",
  );
}

async function printStudentCard(
  student: StudentMember,
) {
  if (portalCredentials.value && !window.confirm("Have you saved the one-time credentials? Opening print preview leaves this registration result.")) return;
  await openCardPrintPreview([student]);
}

async function printSelectedStudents() {
  await openCardPrintPreview(
    selectedStudentList.value,
  );
}

async function printAllStudents() {
  if (preparingAllCards.value) {
    return;
  }

  preparingAllCards.value = true;

  try {
    const allStudents =
      await members.listAllStudents();

    const printableStudents =
      allStudents.filter(
        (student) =>
          student.status !==
          "Pending Approval",
      );

    if (printableStudents.length === 0) {
      toast.add({
        title: "No Students available",
        description:
          "There are no approved Student Library Cards to print.",
        color: "warning",
        icon: "i-lucide-printer",
      });

      return;
    }

    await openCardPrintPreview(
      printableStudents,
    );
  } catch (error) {
    toast.add({
      title:
        "Unable to prepare all Library Cards",
      description:
        auth.getErrorMessage(error),
      color: "error",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    preparingAllCards.value = false;
  }
}


function removeEditPhoto() {
  releasePhotoSelection(
    editPhoto.value,
  );
  editPhoto.value = null;
  removeExistingPhoto.value =
    true;
}

async function openRegistrationWorkspace() {
  if (registrationLoading.value || submitting.value || registrationOpen.value) return;
  registrationLoading.value = true;
  try {
    await termManager.load();
    syncRegistrationMembership();

    try {
      await libraryOptions.loadOperational();
      syncRegistrationEducationSelection();
    } catch {
      toast.add({
        title: "Student choices are unavailable",
        description: "The program and year choices could not be loaded. Try again before registering a Student.",
        color: "warning",
        icon: "i-lucide-refresh-cw",
      });
      return;
    }

    if (
      activeMembershipTerm.value.status !== "Open" ||
      !activeMembershipTerm.value.registrationOpen
    ) {
      toast.add({
        title: "Student registration is closed",
        description: "Open the academic term and allow Student registration first.",
        color: "warning",
        icon: "i-lucide-calendar-x-2",
        actions: [
          {
            label: "Manage Term",
            onClick: async () => {
              await navigateTo("/librarian/membership-term");
            },
          },
        ],
      });
      return;
    }

    registrationInitialized.value = true;
    registrationOpen.value = true;
    await showRegistrationStep(registrationStep.value);
  } catch (error) {
    toast.add({
      title: "Unable to load the academic term",
      description: auth.getErrorMessage(error),
      color: "error",
      icon: "i-lucide-circle-alert",
    });
  } finally {
    registrationLoading.value = false;
  }
}

function cancelRegistration() {
  if (submitting.value) {
    return;
  }

  if (!window.confirm("Clear the current registration draft?")) return;
  resetRegistration();
  void showRegistrationStep(0);
}

function cancelEdit() {
  if (submitting.value) {
    return;
  }

  releasePhotoSelection(
    editPhoto.value,
  );
  editPhoto.value = null;
  removeExistingPhoto.value =
    false;
  editOpen.value = false;
}


watch(
  registrationPhoto,
  (
    value,
    previous,
  ) => {
    if (
      previous &&
      previous !== value
    ) {
      releasePhotoSelection(
        previous,
      );
    }
  },
);

watch(
  editPhoto,
  (
    value,
    previous,
  ) => {
    if (
      previous &&
      previous !== value
    ) {
      releasePhotoSelection(
        previous,
      );
    }

    if (value) {
      removeExistingPhoto.value =
        false;
    }
  },
);

let timer: ReturnType<typeof setTimeout> | undefined;
watch(() => route.query.studentNo, value => { if (typeof value === "string") search.value = value; });
watch(search, () => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    page.value = 1;
    void loadStudents();
  }, 350);
});
watch(
  [
    statusFilter,
    membershipFilter,
    educationalLevelFilter,
    cardStatusFilter,
  ],
  () => {
    page.value = 1;
    void loadStudents();
  },
);

function syncRegistrationEducationSelection() {
  const levels = libraryOptions.educationalLevels.value;
  if (!levels.some((item) => item.value === registrationForm.student.educationalLevelCode)) {
    registrationForm.student.educationalLevelCode = "";
  }

  const programs = libraryOptions.programsForEducationalLevel(registrationForm.student.educationalLevelCode);
  if (!programs.some((item) => item.value === registrationForm.student.programCode)) {
    registrationForm.student.programCode = "";
  }

  const years = libraryOptions.yearLevelsForEducationalLevel(registrationForm.student.educationalLevelCode, registrationForm.student.programCode);
  if (!years.some((item) => item.value === registrationForm.student.yearLevelCode)) {
    registrationForm.student.yearLevelCode = "";
  }
}

watch(
  [
    () => libraryOptions.educationalLevels.value,
    () => registrationForm.student.educationalLevelCode,
    () => registrationForm.student.programCode,
  ],
  syncRegistrationEducationSelection,
  { deep: true },
);

watch(
  () => editForm.educationalLevelCode,
  (levelCode) => {
    if (!libraryOptions.operationalLoaded.value) return;
    const programs = libraryOptions.programsForEducationalLevel(levelCode);
    const currentIsHistorical = Boolean(editForm.programCode) &&
      levelCode === editOriginalEducationCodes.value.educationalLevelCode &&
      editForm.programCode === editOriginalEducationCodes.value.programCode;
    if (!currentIsHistorical && !programs.some((item) => item.value === editForm.programCode)) {
      editForm.programCode = "";
      editForm.yearLevelCode = "";
    }
  },
);

watch(
  () => editForm.programCode,
  () => {
    if (!libraryOptions.operationalLoaded.value) return;
    const years = libraryOptions.yearLevelsForEducationalLevel(editForm.educationalLevelCode, editForm.programCode);
    const currentIsHistorical = Boolean(editForm.yearLevelCode) &&
      editForm.educationalLevelCode === editOriginalEducationCodes.value.educationalLevelCode &&
      editForm.programCode === editOriginalEducationCodes.value.programCode &&
      editForm.yearLevelCode === editOriginalEducationCodes.value.yearLevelCode;
    if (!currentIsHistorical && !years.some((item) => item.value === editForm.yearLevelCode)) {
      editForm.yearLevelCode = "";
    }
  },
);

watch(
  () =>
    registrationForm.student
      .libraryCardStatus,
  (status) => {
    if (
      status === "Released" &&
      !registrationForm.student
        .libraryCardReleaseDate
    ) {
      registrationForm.student
        .libraryCardReleaseDate =
        today;
    }
  },
);

watch(
  () =>
    editForm.libraryCardStatus,
  (status) => {
    if (
      status === "Released" &&
      !editForm
        .libraryCardReleaseDate
    ) {
      editForm.libraryCardReleaseDate =
        today;
    }
  },
);
watch(page, () => void loadStudents());
onMounted(async () => {
  try {
    await termManager.load(true);
    syncRegistrationMembership();
  } catch (error) {
    appLogger.warn("Academic membership term could not be loaded.", error);
  }

  try {
    await libraryOptions.loadOperational();
    syncRegistrationEducationSelection();
  } catch (error) {
    appLogger.warn("Student registration choices could not be loaded.", error);
  }

  await loadStudents();
});

onBeforeUnmount(() => {
  latestStudentRequest++;
  clearTimeout(timer);
  releasePhotoSelection(
    registrationPhoto.value,
  );
  releasePhotoSelection(
    editPhoto.value,
  );
});
</script>

<template>
  <NuxtPage v-if="!isStudentDirectoryRoute" />
  <UContainer v-else class="sncbt-page-shell sncbt-staff-page">
    <div class="sncbt-staff-content mx-auto max-w-[1500px] space-y-6 mb-12">
      <LibrarianPageHeader
        eyebrow="Library Users"
        title="Students"
        description="Manage student profiles, memberships and Library Cards."
        icon="i-lucide-graduation-cap"
      >
        <template #actions>
          <UButton to="/librarian/student-registration-approvals" label="Account assistance" icon="i-lucide-key-round" color="neutral" variant="outline" />
          <UButton to="/librarian/student-self-registration" label="Registration QR" icon="i-lucide-qr-code" color="neutral" variant="outline" />
          <UButton to="/librarian/memberships" label="Renew membership" icon="i-lucide-scan-barcode" color="neutral" variant="outline" />
        </template>
      </LibrarianPageHeader>

      <nav aria-label="Student workspace" class="flex flex-wrap gap-2 border-b border-default pb-3">
        <UButton type="button" label="Student Directory" icon="i-lucide-users" :color="registrationOpen ? 'neutral' : 'primary'" :variant="registrationOpen ? 'ghost' : 'soft'" :aria-pressed="!registrationOpen" :disabled="submitting || registrationLoading" @click="showDirectory" />
        <UButton type="button" label="Register Student" icon="i-lucide-user-plus" :color="registrationOpen ? 'primary' : 'neutral'" :variant="registrationOpen ? 'soft' : 'ghost'" :aria-pressed="registrationOpen" :loading="registrationLoading" :disabled="submitting" @click="openRegistrationWorkspace" />
      </nav>

      <UCard v-show="!registrationOpen">
        <template #header>
          <div class="space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h2 class="font-semibold text-highlighted">Student Directory <span class="ml-1 text-sm font-normal text-muted">{{ pagination.total }} records</span></h2>
              <UButton type="button" label="Reset filters" icon="i-lucide-filter-x" color="neutral" variant="ghost" size="sm" @click="resetDirectoryFilters" />
            </div>
            <UInput v-model="search" icon="i-lucide-search" placeholder="Search name, student number or card" aria-label="Search students" class="w-full" />
            <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <UFormField label="Educational level"><USelect v-model="educationalLevelFilter" :items="educationalLevelItems" class="w-full" /></UFormField>
              <UFormField label="Card status"><USelect v-model="cardStatusFilter" :items="cardStatusItems" class="w-full" /></UFormField>
              <UFormField label="Profile status"><USelect v-model="statusFilter" :items="statusItems" class="w-full" /></UFormField>
              <UFormField label="Membership"><USelect v-model="membershipFilter" :items="memberStatusItems" class="w-full" /></UFormField>
            </div>
          </div>
        </template>

        <div
          class="mb-4 flex flex-col gap-3 rounded-lg border border-default bg-default p-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div class="flex flex-wrap items-center gap-3">
            <UCheckbox
              v-model="allShownSelected"
              :disabled="loading || students.length === 0"
              :label="`Select all shown (${students.length})`"
            />

            <span class="text-sm text-muted" aria-live="polite">
              {{ selectedStudentList.length }}
              {{
                selectedStudentList.length === 1
                  ? "Student selected"
                  : "Students selected"
              }}
              across pages
            </span>
          </div>

          <div class="flex flex-wrap gap-2">
            <UButton
              v-if="selectedStudentList.length > 0"
              label="Clear Selection"
              icon="i-lucide-x"
              color="neutral"
              variant="ghost"
              @click="clearStudentSelection"
            />

            <UButton
              :label="`Print selected (${selectedStudentList.length})`"
              icon="i-lucide-printer"
              color="primary"
              variant="soft"
              :disabled="selectedStudentList.length === 0"
              @click="printSelectedStudents"
            />

            <UTooltip
              text="Prepare every approved Student in the directory, including Students on other pages."
            >
              <UButton
                label="Print all cards"
                icon="i-lucide-printer-check"
                color="primary"
                :loading="preparingAllCards"
                :disabled="loading"
                @click="printAllStudents"
              />
            </UTooltip>
          </div>
        </div>

        <div v-if="loading" class="space-y-3">
          <USkeleton v-for="index in 6" :key="index" class="h-16 w-full" />
        </div>

        <div v-else-if="students.length === 0" class="py-16 text-center">
          <UIcon name="i-lucide-users" class="mx-auto size-10 text-dimmed" />
          <h3 class="mt-3 font-semibold text-highlighted">No student members found</h3>
          <p class="mt-1 text-sm text-muted">Register a student or adjust the filters.</p>
        </div>

        <AppResponsiveDataView v-else mobile-label="Student records" desktop-label="Student records table">
          <template #mobile>
            <div class="sncbt-mobile-record-list">
              <AppRecordCard
                v-for="student in students"
                :key="student.documentId"
                :title="student.fullName"
                :subtitle="`${student.studentNo} · ${student.course}`"
              >
                <template #status>
                  <span class="inline-flex flex-wrap items-center gap-1 text-xs text-muted">Profile <AppStatusBadge :label="student.status" :tone="student.status === 'Active' ? 'success' : 'warning'" /></span>
                </template>
                <template #meta>
                  <span>{{ student.educationalLevel }} · {{ yearGradeLabel(student.educationalLevel, student.yearLevel) }}</span>
                  <span>Card {{ student.libraryCardNo }}</span>
                  <span class="flex flex-wrap items-center gap-1.5">Card status: <UBadge :color="cardStatusColor(student.libraryCardStatus)" variant="soft">{{ student.libraryCardStatus }}</UBadge></span>
                  <span v-if="student.membership" class="flex flex-wrap items-center gap-1.5">Membership: <UBadge :color="membershipColor(student.membership.status)" variant="soft">{{ student.membership.status }}</UBadge><span>Until {{ student.membership.expiryDate }}</span></span>
                  <span v-else>No membership record</span>
                </template>
                <template #actions>
                  <UCheckbox :model-value="isStudentSelected(student)" :aria-label="`Select ${student.fullName} for printing`" @update:model-value="setStudentSelected(student, Boolean($event))" />
                  <UDropdownMenu :items="studentRowActions(student)" :content="{ align: 'end' }">
                    <UButton icon="i-lucide-ellipsis-vertical" color="neutral" variant="outline" size="sm" :aria-label="`Actions for ${student.fullName}`" />
                  </UDropdownMenu>
                </template>
              </AppRecordCard>
            </div>
          </template>
          <template #desktop>
            <UTable :data="students" :columns="columns">
                      <template #select-cell="{ row }">
                        <UCheckbox
                          :model-value="isStudentSelected(row.original)"
                          :aria-label="`Select ${row.original.fullName} for Library Card printing`"
                          @update:model-value="
                            setStudentSelected(
                              row.original,
                              Boolean($event),
                            )
                          "
                        />
                      </template>

                      <template #student-cell="{ row }">
                        <div class="min-w-0">
                          <p class="break-words font-semibold text-highlighted">{{ row.original.fullName }}</p>
                          <p class="truncate text-xs text-muted">
                            {{ row.original.studentNo }}
                            •
                            {{ row.original.educationalLevel }}
                            •
                            {{
                              yearGradeLabel(
                                row.original.educationalLevel,
                                row.original.yearLevel,
                              )
                            }}
                          </p>
                          <p class="break-words text-xs text-muted">
                            {{ row.original.course }}
                          </p>
                        </div>
                      </template>
                      <template #card-cell="{ row }">
                        <p class="font-mono text-sm font-semibold text-highlighted">
                          {{ row.original.libraryCardNo }}
                        </p>

                        <p v-if="row.original.barcode && row.original.barcode !== row.original.libraryCardNo" class="mt-1 font-mono text-xs text-muted">
                          {{ row.original.barcode }}
                        </p>

                        <div class="mt-2 flex flex-wrap items-center gap-2">
                          <UBadge
                            :color="
                              cardStatusColor(
                                row.original.libraryCardStatus,
                              )
                            "
                            variant="soft"
                          >
                            {{
                              row.original.libraryCardStatus
                            }}
                          </UBadge>

                          <span
                            v-if="
                              row.original.libraryCardStatus === 'Released' && row.original.libraryCardReleaseDate
                            "
                            class="text-xs text-muted"
                          >
                            Released
                            {{
                              row.original
                                .libraryCardReleaseDate
                            }}
                          </span>
                        </div>
                      </template>
                      <template #membership-cell="{ row }">
                        <div v-if="row.original.membership">
                          <UBadge :color="membershipColor(row.original.membership.status)" variant="soft">{{ row.original.membership.status }}</UBadge>
                          <p class="mt-1 text-xs text-muted">{{ row.original.membership.semester }} • {{ row.original.membership.academicYear }}</p>
                          <p class="text-xs text-muted">Until {{ row.original.membership.expiryDate }}</p>
                        </div>
                        <UBadge v-else color="error" variant="soft">No Membership</UBadge>
                      </template>
                      <template #status-cell="{ row }">
                        <UBadge :color="row.original.status === 'Active' ? 'success' : 'neutral'" variant="soft">{{ row.original.status }}</UBadge>
                      </template>
                      <template #actions-cell="{ row }">
                        <div class="flex justify-end">
                          <UDropdownMenu :items="studentRowActions(row.original)" :content="{ align: 'end' }">
                            <UButton icon="i-lucide-ellipsis-vertical" color="neutral" variant="outline" size="sm" :aria-label="`Actions for ${row.original.fullName}`" />
                          </UDropdownMenu>
                        </div>
                      </template>
                    </UTable>
          </template>
        </AppResponsiveDataView>

        <template #footer>
          <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p class="text-sm text-muted">Showing {{ students.length }} of {{ pagination.total }} students</p>
            <UPagination v-model:page="page" :total="pagination.total" :items-per-page="pageSize" />
          </div>
        </template>
      </UCard>
      <section v-if="registrationInitialized" v-show="registrationOpen" class="rounded-xl border border-default bg-default p-4 sm:p-6" aria-label="Student registration">
        <UForm ref="registrationFormRef" :state="registrationForm" :validate="validate" novalidate class="space-y-5" @submit="registerStudent" @error="handleRegistrationError">
          <div class="grid grid-cols-1 gap-2 sm:grid-cols-3" aria-label="Registration progress">
            <div v-for="(step, index) in registrationSteps" :key="step.label" class="flex items-center gap-2 rounded-lg border p-3 text-sm" :class="index === registrationStep ? 'border-primary bg-primary/5 font-semibold text-highlighted' : 'border-default text-muted'" :aria-current="index === registrationStep ? 'step' : undefined">
              <UIcon :name="index < registrationStep ? 'i-lucide-check-circle' : step.icon" class="size-5 shrink-0" :class="index <= registrationStep ? 'text-primary' : ''" />
              <span>{{ index + 1 }}. {{ step.label }}</span>
            </div>
          </div>
          <h2 ref="registrationHeading" tabindex="-1" class="text-lg font-semibold text-highlighted outline-none">{{ registrationSteps[registrationStep]?.label }}</h2>
          <UAlert v-if="libraryOptions.error.value" color="warning" variant="soft" title="Program options unavailable" description="Return to the directory and reopen registration to retry." />
          <div v-if="registrationErrors.some(error => errorStep(error.name) === registrationStep)" role="alert" class="rounded-lg border border-error/25 bg-error/5 p-3 text-sm text-error">
            <p class="font-medium">Check the following fields:</p>
            <ul class="mt-1 list-disc space-y-1 pl-5">
              <li v-for="(error, index) in registrationErrors.filter(error => errorStep(error.name) === registrationStep)" :key="index">{{ error.message }}</li>
            </ul>
          </div>
          <fieldset :disabled="submitting" class="min-w-0 space-y-4">
            <div v-show="registrationStep === 0" class="space-y-4">
            <div class="grid gap-4 md:grid-cols-2">
              <UFormField name="student.studentNo" label="Student number" required><StudentRestrictedInput kind="studentNo" v-model="registrationForm.student.studentNo" placeholder="26-000321" class="w-full" /></UFormField>
              <UFormField name="student.sex" label="Sex"><USelect v-model="registrationForm.student.sex" :items="sexItems" class="w-full" /></UFormField>
              <UFormField name="student.firstName" label="First Name" required><StudentRestrictedInput kind="name" v-model="registrationForm.student.firstName"  class="w-full" /></UFormField>
              <UFormField name="student.middleName" label="Middle Name"><StudentRestrictedInput kind="name" v-model="registrationForm.student.middleName"  class="w-full" /></UFormField>
              <UFormField name="student.lastName" label="Last Name" required><StudentRestrictedInput kind="name" v-model="registrationForm.student.lastName"  class="w-full" /></UFormField>
              <UFormField name="student.suffix" label="Suffix"><StudentRestrictedInput kind="suffix" v-model="registrationForm.student.suffix"  class="w-full" /></UFormField>
              <UFormField
                name="student.educationalLevelCode"
                label="Educational Level"
                required
              >
                <USelect
                  v-model="registrationForm.student.educationalLevelCode"
                  :items="registrationEducationalLevelItems"
                  placeholder="Select educational level"
                  value-key="value"
                  :disabled="!referenceChoicesReady"
                  class="w-full"
                />
              </UFormField>

              <UFormField
                name="student.programCode"
                label="Program"
                required
              >
                <USelectMenu
                  v-model="registrationForm.student.programCode"
                  :items="
                    registrationProgramItems
                  "
                  value-key="value"
                  label-key="label"
                  placeholder="Search programs"
                  :disabled="!referenceChoicesReady || !registrationForm.student.educationalLevelCode"
                  class="w-full"
                />
              </UFormField>

              <UFormField
                name="student.yearLevelCode"
                :label="
                  selectedRegistrationLevel?.label ===
                  'Senior High School'
                    ? 'Grade Level'
                    : 'Year Level'
                "
                required
              >
                <USelect
                  v-model="registrationForm.student.yearLevelCode"
                  :items="
                    registrationYearItems
                  "
                  placeholder="Select year or grade"
                  value-key="value"
                  :disabled="!referenceChoicesReady || !registrationForm.student.programCode"
                  class="w-full"
                />
              </UFormField>

              <UFormField
                name="student.section"
                label="Section"
              >
                <USelect :model-value="registrationForm.student.section || '__unassigned__'" :items="sectionOptions" value-key="value" @update:model-value="value => { registrationForm.student.section = sectionFromSelection(value) }" class="w-full" />
                <p v-if="registrationForm.student.section && registrationForm.student.yearLevelCode" class="mt-1 text-xs text-muted">Year & section: {{ compactYearSection(Number(registrationForm.student.yearLevelCode), registrationForm.student.section) }}</p>
              </UFormField>

              <UFormField name="student.contactNo" label="Contact Number">
                <StudentRestrictedInput kind="contactNo"
                  v-model="registrationForm.student.contactNo"
                  placeholder="09XXXXXXXXX"
                  type="tel" autocomplete="tel"
                  class="w-full"
                />
              </UFormField>

              <UFormField
                name="student.address"
                label="Address"
                class="md:col-span-2"
              >
                <StudentRestrictedInput kind="address" multiline
                  v-model="registrationForm.student.address" 
                  :rows="2"
                  placeholder="Street, barangay, city, province"
                  class="w-full"
                />
              </UFormField>
            </div>

            </div>
            <div v-show="registrationStep === 1" class="space-y-4">
            <div class="grid items-start gap-5 xl:grid-cols-[minmax(18rem,22rem)_minmax(0,1fr)]">
              <UFormField
                name="student.photo"
                class="min-w-0"
              >
                <StudentPhotoEditor
                  v-model="registrationPhoto"
                  required
                  :disabled="submitting"
                  title="Library Card Photo"
                  description="Upload and crop a square photo."
                />
              </UFormField>

              <div class="min-w-0">
                <div class="mb-3">
                  <h3 class="font-semibold text-highlighted">
                    Live Library Card Preview
                  </h3>
                  <p class="mt-1 text-sm text-muted">
                    Card number and barcode are assigned on registration.
                  </p>
                </div>

                <div class="rounded-2xl border border-default bg-elevated/30 p-3 sm:p-4">
                  <StudentLibraryCard
                    :student="registrationPreviewStudent"
                    :show-actions="false"
                    display-side="front"
                    fit-preview
                  />
                </div>
              </div>
            </div>

            <div class="rounded-lg border border-default p-4">
              <div class="flex items-start gap-3">
                <div class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <UIcon
                    name="i-lucide-id-card"
                    class="size-5"
                  />
                </div>

                <div>
                  <h3 class="font-semibold text-highlighted">
                    Library Card Processing
                  </h3>

                </div>
              </div>

              <div class="mt-4 grid gap-4 md:grid-cols-2">
                <UFormField
                  name="student.libraryCardStatus"
                  label="Library Card Status"
                  required
                >
                  <USelect
                    v-model="
                      registrationForm.student
                        .libraryCardStatus
                    "
                    :items="
                      LIBRARY_CARD_STATUSES
                    "
                    class="w-full"
                  />
                </UFormField>

                <UFormField
                  name="student.libraryCardReleaseDate"
                  label="Release date"
                  :hint="
                    registrationForm.student
                      .libraryCardStatus ===
                    'Released'
                      ? 'Automatically defaults to today'
                      : 'Optional'
                  "
                >
                  <UInput
                    v-model="
                      registrationForm.student
                        .libraryCardReleaseDate
                    "
                    type="date"
                    class="w-full"
                  />
                </UFormField>
              </div>
            </div>

            </div>
            <div v-show="registrationStep === 2" class="space-y-4">
              <div class="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-default p-3">
                <div class="min-w-0">
                  <p class="font-semibold text-highlighted break-words">{{ [registrationForm.student.firstName, registrationForm.student.middleName, registrationForm.student.lastName, registrationForm.student.suffix].filter(Boolean).join(' ') }}</p>
                  <p class="text-sm text-muted break-words">{{ registrationForm.student.studentNo }} · {{ selectedRegistrationProgram?.label }} · {{ selectedRegistrationYearLevel?.label }}</p>
                </div>
                <UButton type="button" label="Edit details" icon="i-lucide-pencil" color="neutral" variant="ghost" size="sm" @click="showRegistrationStep(0)" />
              </div>
            <div class="rounded-lg border border-default p-4">
              <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h3 class="font-semibold text-highlighted">Initial Membership</h3>

                </div>
                <UButton
                  to="/librarian/membership-term"
                  label="Manage Term"
                  icon="i-lucide-calendar-range"
                  color="neutral"
                  variant="outline"
                  size="sm"
                />
              </div>

              <div class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div class="rounded-md bg-elevated/40 p-3">
                  <p class="text-xs font-semibold uppercase tracking-wide text-muted">Academic Year</p>
                  <p class="mt-2 font-semibold text-highlighted">{{ activeMembershipTerm.academicYear }}</p>
                </div>
                <div class="rounded-md bg-elevated/40 p-3">
                  <p class="text-xs font-semibold uppercase tracking-wide text-muted">Semester</p>
                  <p class="mt-2 font-semibold text-highlighted">{{ activeMembershipTerm.semester }}</p>
                </div>
                <div class="rounded-md bg-elevated/40 p-3">
                  <p class="text-xs font-semibold uppercase tracking-wide text-muted">Valid From</p>
                  <p class="mt-2 font-semibold text-highlighted">{{ activeMembershipTerm.validFrom }}</p>
                </div>
                <div class="rounded-md bg-elevated/40 p-3">
                  <p class="text-xs font-semibold uppercase tracking-wide text-muted">Valid Until</p>
                  <p class="mt-2 font-semibold text-highlighted">{{ activeMembershipTerm.validUntil }}</p>
                </div>
              </div>

              <UAlert
                v-if="activeMembershipTerm.status !== 'Open' || !activeMembershipTerm.registrationOpen"
                class="mt-4"
                color="warning"
                variant="soft"
                icon="i-lucide-calendar-x-2"
                title="Student registration is closed"
                description="Open the academic term before completing this registration."
              />

              <div class="mt-4 grid gap-4 md:grid-cols-2">
                <UFormField
                  name="membership.enrollmentReference"
                  label="Enrollment Reference"
                  hint="Optional"

                >
                  <StudentRestrictedInput kind="reference"
                    v-model="registrationForm.membership.enrollmentReference" 
                    placeholder="Leave blank when not applicable"
                    class="w-full"
                  />
                </UFormField>

                <UFormField
                  name="membership.remarks"
                  label="Remarks"
                  hint="Optional"
                >
                  <StudentRestrictedInput kind="remarks" multiline
                    v-model="registrationForm.membership.remarks" 
                    :rows="2"
                    placeholder="Additional notes about the registration"
                    class="w-full"
                  />
                </UFormField>
              </div>

              <UFormField name="membership.enrollmentVerified" class="mt-4">
                <UCheckbox
                  v-model="registrationForm.membership.enrollmentVerified"
                  label="Enrollment document verified for this semester."
                />
              </UFormField>
            </div>

              <div class="max-w-xl">
              <UFormField
                name="student.email"
                label="Email"
                :required="registrationForm.portalAccount.create"
              >
                <StudentRestrictedInput kind="email"
                  v-model="registrationForm.student.email"
                  type="email"
                  autocomplete="email"
                  class="w-full"
                />
              </UFormField>

              </div>
            <div class="rounded-lg border border-default p-4">
              <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div class="flex min-w-0 items-start gap-3">
                  <div class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <UIcon
                      name="i-lucide-user-round-check"
                      class="size-5"
                    />
                  </div>

                  <div class="min-w-0">
                    <h3 class="font-semibold text-highlighted">
                      Student Portal Account
                    </h3>

                  </div>
                </div>

                <USwitch
                  v-model="registrationForm.portalAccount.create"
                  :disabled="submitting"
                  label="Create account"
                  aria-label="Create Student portal account"
                />
              </div>

              <div
                v-if="registrationForm.portalAccount.create"
                class="mt-4 grid gap-4 md:grid-cols-2"
              >
                <UFormField
                  class="md:col-span-2"
                  name="portalAccount.username"
                  label="Portal Username"
                  description="Defaults to student number."
                >
                  <StudentRestrictedInput kind="username"
                    v-model="registrationForm.portalAccount.username"
                    :placeholder="displayedPortalUsername"
                    autocomplete="off"
                    class="w-full"
                  />
                </UFormField>

                <div class="md:col-span-2">
                  <div class="mb-3">
                    <p class="text-sm font-medium text-highlighted">
                      Temporary Password Setup
                    </p>

                  </div>

                  <div class="grid gap-3 sm:grid-cols-2">
                    <UButton
                      type="button"
                      block
                      icon="i-lucide-wand-sparkles"
                      label="Generate password"
                      :color="
                        registrationForm.portalAccount.passwordMode === 'Generated'
                          ? 'primary'
                          : 'neutral'
                      "
                      :variant="
                        registrationForm.portalAccount.passwordMode === 'Generated'
                          ? 'solid'
                          : 'outline'
                      "
                      @click="setPortalPasswordMode('Generated')"
                    />

                    <UButton
                      type="button"
                      block
                      icon="i-lucide-key-round"
                      label="Enter password"
                      :color="
                        registrationForm.portalAccount.passwordMode === 'Manual'
                          ? 'primary'
                          : 'neutral'
                      "
                      :variant="
                        registrationForm.portalAccount.passwordMode === 'Manual'
                          ? 'solid'
                          : 'outline'
                      "
                      @click="setPortalPasswordMode('Manual')"
                    />
                  </div>
                </div>

                <UAlert
                  v-if="registrationForm.portalAccount.passwordMode === 'Generated'"
                  class="md:col-span-2"
                  color="info"
                  variant="soft"
                  icon="i-lucide-shield-check"
                  title="Secure password will be generated"
                  description="Copy the temporary password after registration and share it privately."
                />

                <template
                  v-if="registrationForm.portalAccount.passwordMode === 'Manual'"
                >
                  <UFormField
                    name="portalAccount.temporaryPassword"
                    label="Temporary Password"
                    description="Enter a strong password agreed with the Student."
                    required
                  >
                    <UInput
                      v-model="registrationForm.portalAccount.temporaryPassword"
                      :type="showRegistrationPassword ? 'text' : 'password'"
                      autocomplete="new-password"
                      placeholder="Enter 12–128 characters"
                      class="w-full font-mono"
                    >
                      <template #trailing>
                        <UButton
                          type="button"
                          :icon="
                            showRegistrationPassword
                              ? 'i-lucide-eye-off'
                              : 'i-lucide-eye'
                          "
                          color="neutral"
                          variant="ghost"
                          square
                          :aria-label="
                            showRegistrationPassword
                              ? 'Hide temporary password'
                              : 'Show temporary password'
                          "
                          @click="() => { showRegistrationPassword = !showRegistrationPassword; }"
                        />
                      </template>
                    </UInput>
                  </UFormField>

                  <UFormField
                    name="portalAccount.confirmTemporaryPassword"
                    label="Confirm Temporary Password"
                    description="Enter the same password again."
                    required
                  >
                    <UInput
                      v-model="portalPasswordConfirmation"
                      :type="showRegistrationPasswordConfirmation ? 'text' : 'password'"
                      autocomplete="new-password"
                      placeholder="Re-enter the password"
                      class="w-full font-mono"
                    >
                      <template #trailing>
                        <UButton
                          type="button"
                          :icon="
                            showRegistrationPasswordConfirmation
                              ? 'i-lucide-eye-off'
                              : 'i-lucide-eye'
                          "
                          color="neutral"
                          variant="ghost"
                          square
                          :aria-label="
                            showRegistrationPasswordConfirmation
                              ? 'Hide password confirmation'
                              : 'Show password confirmation'
                          "
                          @click="() => { showRegistrationPasswordConfirmation = !showRegistrationPasswordConfirmation; }"
                        />
                      </template>
                    </UInput>
                  </UFormField>

                  <div class="rounded-xl border border-default bg-default/70 p-4 md:col-span-2">
                    <p class="text-xs font-semibold uppercase tracking-wide text-muted">
                      Password requirements
                    </p>
                    <div class="mt-3 grid gap-2 sm:grid-cols-2">
                      <div
                        v-for="check in manualPasswordChecks"
                        :key="check.label"
                        class="flex items-center gap-2 text-xs"
                        :class="check.met ? 'text-success' : 'text-muted'"
                      >
                        <UIcon
                          :name="check.met ? 'i-lucide-circle-check' : 'i-lucide-circle'"
                          class="size-4 shrink-0"
                        />
                        <span>{{ check.label }}</span>
                      </div>
                    </div>
                  </div>

                  <UAlert
                    class="md:col-span-2"
                    color="warning"
                    variant="soft"
                    icon="i-lucide-key-round"
                    title="Keep the password private"
                    description="Do not use a shared default password. Confirm the password privately with the Student and instruct the Student to change it after the first sign-in."
                  />
                </template>
              </div>
            </div>

            </div>
          </fieldset>
          <UAlert v-if="registrationSaveError" color="error" variant="soft" title="Registration failed" :description="registrationSaveError" />
          <div class="flex flex-wrap items-center justify-between gap-3 border-t border-default pt-4">
            <UButton type="button" label="Clear form" color="neutral" variant="ghost" :disabled="submitting" @click="cancelRegistration" />
            <div class="flex flex-wrap gap-2">
              <UButton v-if="registrationStep > 0" type="button" label="Back" icon="i-lucide-arrow-left" color="neutral" variant="outline" :disabled="submitting" @click="previousRegistrationStep" />
              <UButton v-if="registrationStep < registrationSteps.length - 1" type="button" label="Continue" trailing-icon="i-lucide-arrow-right" color="primary" :disabled="submitting || !referenceChoicesReady" @click="nextRegistrationStep" />
              <UButton v-else type="submit" label="Register & generate card" icon="i-lucide-id-card" color="primary" :loading="submitting" :disabled="submitting || !referenceChoicesReady || activeMembershipTerm.status !== 'Open' || !activeMembershipTerm.registrationOpen" />
            </div>
          </div>
        </UForm>
      </section>
    </div>

    <UModal v-model:open="cardOpen" :dismissible="!portalCredentials" :ui="{ content: 'sm:max-w-6xl max-h-[94dvh] overflow-y-auto' }">
      <template #content>
        <div class="bg-default p-6 sm:p-8">
          <div class="mb-5 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <h2 class="text-xl font-bold text-highlighted">
                Student Library ID Card
              </h2>
            </div>

            <div class="flex flex-wrap gap-2">
              <UButton
                v-if="selectedStudent"
                label="Print Card"
                icon="i-lucide-printer"
                color="primary"
                @click="printStudentCard(selectedStudent)"
              />

              <UButton
                :label="registrationOpen ? 'Register another' : 'Close'"
                icon="i-lucide-x"
                color="neutral"
                variant="outline"
                @click="closeCardPreview"
              />
            </div>
          </div>

          <div
            v-if="portalCredentials"
            class="mb-6 rounded-2xl border border-success/40 bg-success/5 p-5"
          >
            <div class="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div class="flex min-w-0 items-start gap-3">
                <div class="flex size-10 shrink-0 items-center justify-center rounded-xl bg-success/15 text-success">
                  <UIcon
                    name="i-lucide-shield-check"
                    class="size-5"
                  />
                </div>
                <div>
                  <h3 class="font-semibold text-highlighted">
                    Student Portal Account Created
                  </h3>
                  <p class="mt-1 text-sm text-muted">
                    These credentials are shown only in this registration result. Copy them before closing this window.
                  </p>
                </div>
              </div>

              <UButton
                label="Copy Credentials"
                icon="i-lucide-copy"
                color="primary"
                variant="soft"
                @click="copyPortalCredentials"
              />
            </div>

            <div class="mt-5 grid gap-4 md:grid-cols-2">
              <UFormField label="Username">
                <UInput
                  :model-value="portalCredentials.username"
                  readonly
                  class="w-full font-mono"
                />
              </UFormField>

              <UFormField label="Email">
                <UInput
                  :model-value="portalCredentials.email"
                  readonly
                  class="w-full"
                />
              </UFormField>

              <UFormField
                label="Temporary Password"
                class="md:col-span-2"
              >
                <UInput
                  :model-value="portalCredentials.temporaryPassword"
                  :type="showTemporaryPassword ? 'text' : 'password'"
                  readonly
                  class="w-full font-mono"
                >
                  <template #trailing>
                    <UButton
                      :icon="
                        showTemporaryPassword
                          ? 'i-lucide-eye-off'
                          : 'i-lucide-eye'
                      "
                      color="neutral"
                      variant="ghost"
                      square
                      :aria-label="
                        showTemporaryPassword
                          ? 'Hide temporary password'
                          : 'Show temporary password'
                      "
                      @click="() => { showTemporaryPassword = !showTemporaryPassword; }"
                    />
                  </template>
                </UInput>
              </UFormField>
            </div>

            <UAlert
              class="mt-4"
              color="warning"
              variant="soft"
              icon="i-lucide-triangle-alert"
              title="Confidential credentials"
              description="Share credentials privately. Ask the student to change the temporary password."
            />
          </div>

          <StudentLibraryCard
            v-if="selectedStudent"
            :student="selectedStudent"
            :membership="selectedStudent.membership"
          />
        </div>
      </template>
    </UModal>

    <UModal :open="detailsOpen" title="Student details" description="Student information, account and registration history." :dismissible="!enrollmentSaving" :close="!enrollmentSaving" :ui="{ content: 'sm:max-w-2xl' }" @update:open="closeStudentDetails">
      <template #body>
        <div v-if="detailStudent" class="space-y-5">
          <div class="flex items-center gap-3">
            <div class="min-w-0"><h3 class="break-words text-lg font-semibold text-highlighted">{{ detailStudent.fullName }}</h3><p class="text-sm text-muted">{{ detailStudent.studentNo }}</p></div>
            <UBadge class="ml-auto" :color="detailStudent.status === 'Active' ? 'success' : 'warning'" variant="soft">{{ detailStudent.status }}</UBadge>
          </div>
          <section class="rounded-lg border border-default p-4 space-y-3">
            <h4 class="font-semibold text-highlighted">Personal and school information</h4>
            <dl class="grid gap-3 text-sm sm:grid-cols-2">
              <div v-for="entry in [{label:'Educational level',value:detailStudent.educationalLevel},{label:'Course / program',value:detailStudent.course},{label:'Year / grade',value:yearGradeLabel(detailStudent.educationalLevel, detailStudent.yearLevel)},{label:'Section',value:detailStudent.section},{label:'Email',value:detailStudent.email},{label:'Contact number',value:detailStudent.contactNo},{label:'Address',value:detailStudent.address},{label:'Sex',value:detailStudent.sex}]" :key="entry.label" class="min-w-0"><dt class="text-muted">{{ entry.label }}</dt><dd class="break-words text-highlighted">{{ entry.value || '—' }}</dd></div>
            </dl>
          </section>
          <section class="rounded-lg border border-default p-4 space-y-3">
            <h4 class="font-semibold text-highlighted">Library card and membership</h4>
            <dl class="grid gap-3 text-sm sm:grid-cols-2">
              <div><dt class="text-muted">Library card</dt><dd>{{ detailStudent.libraryCardNo || 'Not issued' }}</dd></div>
              <div><dt class="text-muted">Card status</dt><dd>{{ detailStudent.libraryCardStatus }}</dd></div>
              <div><dt class="text-muted">Release date</dt><dd>{{ detailStudent.libraryCardReleaseDate || 'Not released' }}</dd></div>
              <div><dt class="text-muted">Membership</dt><dd>{{ detailStudent.membership?.status || 'Not registered' }}</dd></div>
              <div><dt class="text-muted">Academic term</dt><dd>{{ detailStudent.membership?.academicYear || '—' }} {{ detailStudent.membership?.semester || '' }}</dd></div>
              <div><dt class="text-muted">Enrollment</dt><dd>{{ detailStudent.membership?.enrollmentVerified ? 'Verified' : 'Not verified' }}</dd></div>
            </dl>
            <div v-if="detailStudent.status === 'Active' && detailStudent.membership?.storedStatus === 'Active' && !detailStudent.membership.enrollmentVerified" class="border-t border-default pt-3 space-y-3">
              <UCheckbox v-model="enrollmentConfirmed" label="I have checked the student's current proof of enrollment." :disabled="enrollmentSaving" />
              <UButton label="Verify enrollment" icon="i-lucide-check-circle" :disabled="!enrollmentConfirmed" :loading="enrollmentSaving" @click="confirmEnrollment" />
            </div>
          </section>
          <section class="space-y-3">
            <h4 class="font-semibold text-highlighted">Registration history</h4>
            <UAlert v-if="detailsError" color="error" variant="soft" :description="detailsError" />
            <USkeleton v-if="detailsLoading" class="h-20 w-full" />
            <p v-else-if="!registrationDetails.length && !detailsError" class="text-sm text-muted">No online registration record found. This student may have been registered by the librarian.</p>
            <div v-for="record in registrationDetails" :key="record.documentId" class="rounded-lg border border-default p-3 space-y-2 text-sm">
              <div class="flex flex-wrap items-center justify-between gap-2"><p class="font-medium">{{ record.requestNo }}</p><UBadge variant="soft" :color="record.status === 'Verified' ? 'success' : 'neutral'">{{ record.status === 'Verified' ? 'Registered' : record.status }}</UBadge></div>
              <p class="text-muted">Submitted: {{ record.submittedAt ? new Date(record.submittedAt).toLocaleString() : '—' }}</p>
              <dl class="grid gap-2 sm:grid-cols-2"><div><dt class="text-muted">Submitted name</dt><dd>{{ record.fullName }}</dd></div><div><dt class="text-muted">Username</dt><dd>{{ record.account?.username || record.portalUsername || '—' }}</dd></div><div><dt class="text-muted">Account</dt><dd>{{ record.account ? (record.account.blocked ? 'Blocked' : record.account.confirmed ? 'Ready to sign in' : 'Not activated') : 'Not linked' }}</dd></div><div><dt class="text-muted">Enrollment reference</dt><dd>{{ record.enrollmentReference || '—' }}</dd></div><div><dt class="text-muted">Submitted course</dt><dd>{{ record.course || '—' }}</dd></div><div><dt class="text-muted">Submitted term</dt><dd>{{ record.academicYear }} {{ record.semester }}</dd></div></dl>
              <p v-if="record.reviewNotes" class="break-words text-muted">{{ record.reviewNotes }}</p>
              <UButton v-if="record.status === 'Pending Verification'" :to="{ path: '/librarian/student-registration-approvals', query: { legacy: '1', studentNo: detailStudent.studentNo } }" label="Review earlier registration" variant="outline" color="neutral" />
            </div>
          </section>
        </div>
      </template>
      <template #footer>
        <div class="flex w-full flex-wrap justify-end gap-2"><UButton v-if="detailStudent" :to="`/librarian/students/${encodeURIComponent(detailStudent.documentId)}/record`" label="Full student record" variant="outline" color="neutral" :disabled="enrollmentSaving"/><UButton label="Close" color="neutral" :disabled="enrollmentSaving" @click="closeStudentDetails(false)"/></div>
      </template>
    </UModal>

    <UModal
      :open="cardStatusOpen"
      title="Update library card status"
      description="Record the progress of the printed library card."
      :dismissible="!cardStatusSaving"
      :close="!cardStatusSaving"
      :ui="{ content: 'sm:max-w-md' }"
      @update:open="closeCardStatus"
    >
      <template #body>
        <div v-if="cardStatusStudent" class="space-y-4">
          <div class="rounded-lg border border-default p-3">
            <p class="break-words font-semibold text-highlighted">{{ cardStatusStudent.fullName }}</p>
            <p class="mt-1 text-sm text-muted">{{ cardStatusStudent.libraryCardNo }}</p>
            <div class="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
              Current status
              <UBadge :color="cardStatusColor(cardStatusStudent.libraryCardStatus)" variant="soft">{{ cardStatusStudent.libraryCardStatus }}</UBadge>
            </div>
            <p v-if="cardStatusStudent.libraryCardStatus === 'Released' && cardStatusStudent.libraryCardReleaseDate" class="mt-1 text-xs text-muted">Released {{ cardStatusStudent.libraryCardReleaseDate }}</p>
          </div>
          <UFormField label="New status">
            <USelect v-model="quickCardStatus" :items="quickCardStatuses" :disabled="cardStatusSaving" class="w-full" />
          </UFormField>
          <p v-if="quickCardStatus === 'Released' && cardStatusStudent.libraryCardStatus !== 'Released'" class="text-sm text-muted">Confirm that the printed card has been handed to the student. Today's Philippine date will be recorded.</p>
          <p v-else-if="cardStatusStudent.libraryCardStatus === 'Released' && quickCardStatus !== 'Released'" class="text-sm text-warning">Use this only to correct an incorrect release. The recorded release date will be cleared.</p>
          <p v-else-if="quickCardStatus === 'Printed'" class="text-sm text-muted">Confirm that the physical card has been printed and checked.</p>
          <UAlert v-if="cardStatusError" color="error" variant="soft" title="Unable to update card status" :description="cardStatusError" />
        </div>
      </template>
      <template #footer>
        <div class="flex w-full flex-wrap justify-end gap-2">
          <UButton label="Cancel" color="neutral" variant="outline" :disabled="cardStatusSaving" @click="closeCardStatus(false)" />
          <UButton label="Save status" color="primary" :loading="cardStatusSaving" :disabled="cardStatusSaving || !cardStatusStudent || quickCardStatus === cardStatusStudent.libraryCardStatus" @click="saveCardStatus" />
        </div>
      </template>
    </UModal>

    <UModal v-model:open="editOpen" :ui="{ content: 'sm:max-w-2xl max-h-[90dvh] overflow-y-auto' }">
      <template #content>
        <div class="bg-default p-6 sm:p-8">
          <h2 class="text-xl font-bold text-highlighted">Edit Student Profile</h2>
          <p class="mt-1 text-sm text-muted">Student number, card number, and barcode remain unchanged.</p>
          <div class="mt-6 space-y-5">
            <StudentPhotoEditor
              v-model="editPhoto"
              :existing-url="
                removeExistingPhoto
                  ? null
                  : selectedStudent?.photoUrl
              "
              allow-remove
              :disabled="submitting"
              title="Library Card Photo"
              description="Change the Student photo, adjust the 1:1 crop, or remove the current image."
              @remove="removeEditPhoto"
            />

            <UAlert
              v-if="removeExistingPhoto"
              color="warning"
              variant="soft"
              icon="i-lucide-image-off"
              title="Photo will be removed"
              description="Save the Student profile to remove the current Library Card photo. Choosing a new cropped photo will replace it instead."
            />

            <div class="grid gap-4 md:grid-cols-2">
              <UFormField label="First Name"><StudentRestrictedInput kind="name" v-model="editForm.firstName" class="w-full" /></UFormField>
            <UFormField label="Middle Name"><StudentRestrictedInput kind="name" v-model="editForm.middleName" class="w-full" /></UFormField>
            <UFormField label="Last Name"><StudentRestrictedInput kind="name" v-model="editForm.lastName" class="w-full" /></UFormField>
            <UFormField label="Suffix"><StudentRestrictedInput kind="suffix" v-model="editForm.suffix" class="w-full" /></UFormField>
            <UFormField
              label="Educational Level"
            >
              <USelect
                v-model="editForm.educationalLevelCode"
                :items="registrationEducationalLevelItems"
                value-key="value"
                :disabled="!referenceChoicesReady"
                class="w-full"
              />
            </UFormField>

            <UFormField
              label="Program"
            >
              <USelectMenu
                v-model="editForm.programCode"
                :items="
                  editProgramItems
                "
                value-key="value"
                label-key="label"
                  placeholder="Search programs"
                :disabled="!referenceChoicesReady || !editForm.educationalLevelCode"
                class="w-full"
              />
            </UFormField>

            <UFormField
              :label="
                selectedEditLevel?.label ===
                'Senior High School'
                  ? 'Grade Level'
                  : 'Year Level'
              "
            >
              <USelect
                v-model="editForm.yearLevelCode"
                :items="
                  editYearItems
                "
                value-key="value"
                :disabled="!referenceChoicesReady || !editForm.programCode"
                class="w-full"
              />
            </UFormField>

            <UFormField label="Section">
              <USelect :model-value="editForm.section || '__unassigned__'" :items="editSectionOptions" value-key="value" @update:model-value="updateEditSection" class="w-full" />
            </UFormField>

            <UFormField label="Email">
              <StudentRestrictedInput kind="email"
                v-model="editForm.email"
                type="email"
                class="w-full"
              />
            </UFormField>

            <UFormField label="Contact Number">
              <StudentRestrictedInput kind="contactNo"
                v-model="editForm.contactNo"
                class="w-full"
              />
            </UFormField>

            <UFormField
              label="Address"
              class="md:col-span-2"
            >
              <StudentRestrictedInput kind="address" multiline
                v-model="editForm.address"
                :rows="2"
                class="w-full"
              />
            </UFormField>

            <UFormField
              label="Library Card Status"
            >
              <USelect
                v-model="
                  editForm.libraryCardStatus
                "
                :items="
                  LIBRARY_CARD_STATUSES
                "
                class="w-full"
              />
            </UFormField>

            <UFormField
              label="Date of Release"
              :hint="
                editForm.libraryCardStatus ===
                'Released'
                  ? 'Defaults to today when blank'
                  : 'Optional'
              "
            >
              <UInput
                v-model="
                  editForm.libraryCardReleaseDate
                "
                type="date"
                class="w-full"
              />
            </UFormField>

            <UFormField label="Status">
              <USelect
                v-model="editForm.status"
                :items="statusItems.slice(1)"
                class="w-full"
              />
            </UFormField>
            </div>
          </div>
          <div class="mt-6 flex justify-end gap-3">
            <UButton label="Cancel" color="neutral" variant="outline" :disabled="submitting" @click="cancelEdit" />
            <UButton label="Save Changes" icon="i-lucide-save" color="primary" :loading="submitting" @click="saveStudent" />
          </div>
        </div>
      </template>
    </UModal>
  </UContainer>
</template>
