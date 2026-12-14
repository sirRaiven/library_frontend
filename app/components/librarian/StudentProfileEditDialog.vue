<script setup lang="ts">
import { displayProgram } from "~/utils/display-text";
import StudentRestrictedInput from "~/components/shared/StudentRestrictedInput.vue";
import StudentPhotoEditor from "~/components/librarian/StudentPhotoEditor.vue";
import { studentProfileInputErrors } from "~/utils/student-input-rules";
import { sectionOptions, sectionFromSelection, validStudentSection } from "~/utils/student-registration-format";
import { LIBRARY_CARD_STATUSES, type LibraryCardStatus } from "~/constants/studentPrograms";
import type { StudentMember, StudentStatus } from "~/composables/useLibraryMembers";
import type { CroppedStudentPhoto } from "~/types/studentPhoto";

const props = defineProps<{ student: StudentMember }>();
const emit = defineEmits<{ close: []; saved: [student: StudentMember]; "update:busy": [busy: boolean] }>();
const members = useLibraryMembers();
const libraryOptions = useLibraryOptions();
const auth = useAuth();
const toast = useToast();
const submitting = ref(false);
const formError = ref("");
const optionsError = ref("");
let disposed = false;
const editPhoto = ref<CroppedStudentPhoto | null>(null);
const removeExistingPhoto = ref(false);
const selectedStudent = computed(() => props.student);
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const statusItems = ["Active", "Inactive", "Suspended", "Graduated", "Dropped"];
const registrationEducationalLevelItems = computed(() => libraryOptions.educationalLevels.value);
function releasePhotoSelection(photo: CroppedStudentPhoto | null) {
  if (photo?.previewUrl.startsWith("blob:")) URL.revokeObjectURL(photo.previewUrl);
}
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

const selectedEditLevel = computed(() =>
  libraryOptions.educationalLevels.value.find(
    (item) => item.value === editForm.educationalLevelCode,
  ) ?? null,
);

const editProgramItems = computed(() => {
  const active = libraryOptions.programsForEducationalLevel(editForm.educationalLevelCode);
  const preserveHistorical =
    editForm.educationalLevelCode === editOriginalEducationCodes.value.educationalLevelCode &&
    editForm.programCode === editOriginalEducationCodes.value.programCode;
  return (preserveHistorical
    ? libraryOptions.withHistoricalValue(active, editForm.programCode)
    : active).map(item => ({ ...item, label: displayProgram(item.label) }));
});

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

function initialize(student: StudentMember) {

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

}

function removeEditPhoto() {
  releasePhotoSelection(
    editPhoto.value,
  );
  editPhoto.value = null;
  removeExistingPhoto.value =
    true;
}

initialize(props.student);
const originalForm = { ...editForm };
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

// Opening an editor from a record must not depend on the directory's initialization.
onMounted(() => {
  if (!libraryOptions.operationalLoaded.value) void libraryOptions.loadOperational().catch(() => {
    optionsError.value = "Education options could not be loaded. You can still update other profile details.";
  });
});
onBeforeUnmount(() => { disposed = true; releasePhotoSelection(editPhoto.value); });
function cancelEdit() {
  if (!submitting.value) emit("close");
}
async function saveStudent() {
  if (submitting.value) return;
  formError.value = "";
  const target = props.student;
  const changed = new Set(Object.keys(editForm).filter(key => String((editForm as Record<string, unknown>)[key] ?? "") !== String((originalForm as Record<string, unknown>)[key] ?? "")));
  const errors = studentProfileInputErrors({ ...editForm }, "").filter(error => changed.has(error.name));
  if (errors.length) { formError.value = errors[0]?.message || "Check student information."; return; }
  const { educationalLevelCode, programCode, yearLevelCode, ...profileFields } = editForm;
  const educationChanged = educationalLevelCode !== editOriginalEducationCodes.value.educationalLevelCode || programCode !== editOriginalEducationCodes.value.programCode || yearLevelCode !== editOriginalEducationCodes.value.yearLevelCode;
  if (educationChanged && (!educationalLevelCode || !programCode || !yearLevelCode)) {
    formError.value = "Select the educational level, program, and year or grade before saving."; return;
  }
  submitting.value = true;
  emit("update:busy", true);
  try {
    const photoId = editPhoto.value ? (await members.uploadStudentPhoto(editPhoto.value.file, target.studentNo)).id : undefined;
    const photoWasRemoved = removeExistingPhoto.value && !photoId;
    const response = await members.updateStudent(target.documentId, {
      ...profileFields,
      libraryCardReleaseDate: profileFields.libraryCardStatus === "Released" ? profileFields.libraryCardReleaseDate : "",
      ...(educationChanged ? { educationalLevelCode, programCode, yearLevelCode } : {}),
      ...(photoId ? { photoId } : {}),
      ...(photoWasRemoved ? { removePhoto: true } : {}),
    });
    toast.add({ title: "Student profile updated", color: "success", icon: "i-lucide-check" });
    if (!disposed) {
      emit("update:busy", false);
      emit("saved", response.data);
    }
  } catch (error) {
    formError.value = auth.getErrorMessage(error);
  } finally {
    submitting.value = false;
    if (!disposed) emit("update:busy", false);
  }
}
</script>
<template>
  <UModal :open="true" title="Edit Student Profile" :description="`${student.fullName}, ${student.studentNo}`" :dismissible="false" :close="!submitting" :ui="{ content: 'sm:max-w-2xl', body: 'min-h-0 overflow-y-auto', footer: 'justify-end' }" @update:open="value => { if (!value) cancelEdit() }">
    <template #body>
      <fieldset :disabled="submitting" class="min-w-0 space-y-5">
        <p class="text-xs text-muted">Student number, card number and barcode remain unchanged.</p>
        <UAlert v-if="optionsError" color="warning" variant="soft" :description="optionsError" />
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
              description="Upload or replace the photo used on the Library Card."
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

            <UFormField v-if="editForm.libraryCardStatus === 'Released'" label="Date of release" description="Uses today when left blank.">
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
                :items="statusItems"
                class="w-full"
              />
            </UFormField>
            </div>
          
      </fieldset>
    </template>
    <template #footer>
      <div class="w-full space-y-2">
        <p v-if="formError" class="text-sm text-error" role="alert">{{ formError }}</p>
        <div class="flex flex-wrap justify-end gap-2">
        <UButton label="Cancel" color="neutral" variant="outline" :disabled="submitting" @click="cancelEdit" />
        <UButton label="Save changes" color="primary" :loading="submitting" :disabled="submitting" @click="saveStudent" />
        </div>
      </div>
    </template>
  </UModal>
</template>
