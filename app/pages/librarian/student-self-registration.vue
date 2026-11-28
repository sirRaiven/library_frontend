<script setup lang="ts">
import { localLibraryReport, type LibrarianExportChoice } from "~/utils/librarian-export-choices";
import QRCode from "qrcode";

definePageMeta({ layout: "librarian", title: "Student Registration QR Code" });

const registration = useStudentSelfRegistration();
const toast = useToast();
const generatingLink = ref(true);
const registrationUrl = ref("");
const qrDataUrl = ref("");
const qrGenerationError = ref("");
const linkInput = ref<HTMLInputElement | null>(null);
const localOnly = computed(() => {
  if (!registrationUrl.value) return false;
  const host = new URL(registrationUrl.value).hostname;
  return host === "localhost" || host.endsWith(".localhost") || /^127\./.test(host) || host === "[::1]";
});
const ready = computed(() => Boolean(registrationUrl.value && qrDataUrl.value && !generatingLink.value));

async function generateLink() {
  if (generatingLink.value) return;
  generatingLink.value = true;
  qrGenerationError.value = "";
  registrationUrl.value = "";
  qrDataUrl.value = "";
  try {
    const result = await registration.createAccessLink();
    const url = new URL(result.registrationUrl || new URL("/student-registration", window.location.origin).href);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password ||
        url.pathname !== "/student-registration" || url.search || url.hash || /^localhost\d+$/i.test(url.hostname) ||
        ["0.0.0.0", "[::]"].includes(url.hostname)) {
      throw new Error("Invalid registration URL. Check PUBLIC_FRONTEND_URL in Strapi.");
    }
    if (!import.meta.dev && url.protocol !== "https:") throw new Error("The registration URL must use HTTPS in production.");
    const image = await QRCode.toDataURL(url.href, { width: 720, margin: 4, errorCorrectionLevel: "M" });
    registrationUrl.value = url.href;
    qrDataUrl.value = image;
  } catch (error) {
    qrGenerationError.value = registration.errorMessage(error) || "Unable to generate the registration link.";
  } finally {
    generatingLink.value = false;
  }
}

async function copyLink() {
  if (!ready.value) return;
  try {
    if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
    await navigator.clipboard.writeText(registrationUrl.value);
  } catch {
    // HTTP LAN origins do not normally expose the Clipboard API.
    linkInput.value?.focus();
    linkInput.value?.select();
    let copied = false;
    try { copied = document.execCommand("copy"); } catch { /* manual copy remains available */ }
    if (!copied) {
      toast.add({ title: "Link selected", description: "Press Ctrl+C or use your device's Copy action.", color: "neutral" });
      return;
    }
  }
  toast.add({ title: "Registration link copied", color: "success", icon: "i-lucide-copy-check" });
}

function downloadQr() {
  if (!ready.value) return;
  const link = document.createElement("a");
  link.href = qrDataUrl.value;
  link.download = "sncbt-student-registration-qr.png";
  link.click();
}

async function printQr() {
  if (!ready.value) return;
  const popup = window.open("", "_blank", "width=760,height=900");
  if (!popup) {
    toast.add({ title: "Allow pop-ups to print the QR code", color: "warning" });
    return;
  }
  const doc = popup.document;
  doc.title = "SNCBT Library — Student Registration";
  doc.documentElement.lang = "en";
  const style = doc.createElement("style");
  style.textContent = "@page{size:A4 portrait;margin:15mm}body{font:16px Arial,sans-serif;text-align:center;color:#111;background:#fff;padding:12mm 0}h1{font-size:25px;margin:0 0 8px}p{margin:10px 0}img{width:85mm;max-width:100%;height:auto;display:block;margin:8mm auto}.url{font-size:12px;overflow-wrap:anywhere}";
  doc.head.append(style);
  const heading = doc.createElement("h1");
  heading.textContent = "SNCBT Library";
  const subtitle = doc.createElement("p");
  subtitle.textContent = "Scan to register for library membership.";
  const image = doc.createElement("img");
  image.alt = "Student registration QR code";
  const url = doc.createElement("p");
  url.className = "url";
  url.textContent = registrationUrl.value;
  doc.body.replaceChildren(heading, subtitle, image, url);
  try {
    image.src = qrDataUrl.value;
    await image.decode();
    if (!popup.closed) { popup.focus(); popup.print(); }
  } catch {
    popup.close();
    toast.add({ title: "Could not prepare the print preview", color: "error" });
  }
}

onMounted(() => { generatingLink.value = false; void generateLink(); });

const reportChoices: LibrarianExportChoice[] = [{
  label: "Registration Summary",
  scope: "Includes the current registration and approval totals.",
  async load() {
    const { meta: { summary } } = await registration.listRequests({ type: "Registration", pageSize: 1 });
    return localLibraryReport("Registration Summary", ["Status", "Requests"], [
      ["Pending Verification", summary.pendingRegistrations],
      ["Approved", summary.approvedRegistrations],
      ["Rejected", summary.rejectedRegistrations],
    ]);
  },
}];
</script>

<template>
  <div class="sncbt-page-shell sncbt-staff-page sncbt-specialist-page space-y-5">
    <LibrarianPageHeader :report-choices="reportChoices" title="Registration QR Code" icon="i-lucide-qr-code">
      <template #actions>
        <UButton to="/librarian/students" label="Students" icon="i-lucide-arrow-left" color="neutral" variant="outline" />
        <UButton to="/librarian/student-registration-approvals" label="Approvals" icon="i-lucide-clipboard-check" color="primary" />
      </template>
    </LibrarianPageHeader>

    <section class="rounded-xl border border-default bg-default p-4 sm:p-6" aria-label="Student registration QR code">
      <div v-if="generatingLink" class="grid gap-6 md:grid-cols-[250px_minmax(0,1fr)] md:items-center" role="status" aria-label="Preparing registration QR code">
        <USkeleton class="mx-auto aspect-square w-full max-w-[250px] rounded-lg" />
        <div class="space-y-3"><USkeleton class="h-5 w-40" /><USkeleton class="h-10 w-full" /><USkeleton class="h-9 w-44" /></div>
      </div>
      <div v-else-if="qrGenerationError" class="space-y-3">
        <UAlert color="error" variant="soft" icon="i-lucide-circle-alert" title="Unable to generate QR code" :description="qrGenerationError" />
        <p class="text-sm text-muted">Check the frontend URL in Strapi if the problem persists.</p>
        <UButton label="Try again" icon="i-lucide-refresh-cw" color="neutral" variant="outline" @click="generateLink" />
      </div>
      <div v-else-if="ready" class="grid gap-6 md:grid-cols-[250px_minmax(0,1fr)] md:items-center">
        <div class="mx-auto w-full max-w-[250px] rounded-lg border border-default bg-white p-2">
          <img :src="qrDataUrl" alt="QR code for the student registration link" width="720" height="720" class="aspect-square h-auto w-full" />
        </div>
        <div class="min-w-0 space-y-4">
          <div>
            <h2 class="text-lg font-semibold text-highlighted">Student registration</h2>
            <p class="mt-1 text-sm text-muted">Scan to register. Librarian approval is required.</p>
          </div>
          <div class="space-y-1.5">
            <label for="registration-link" class="text-sm font-medium text-highlighted">Registration link</label>
            <div class="flex flex-col gap-2 sm:flex-row">
              <input id="registration-link" ref="linkInput" :value="registrationUrl" readonly class="min-w-0 flex-1 rounded-md border border-default bg-elevated px-3 py-2 text-sm text-highlighted focus-visible:outline-2 focus-visible:outline-primary" @click="linkInput?.select()" />
              <UButton label="Copy link" icon="i-lucide-copy" color="neutral" variant="outline" @click="copyLink" />
            </div>
          </div>
          <UAlert v-if="localOnly" color="warning" variant="soft" icon="i-lucide-info" title="This link works only on this computer." />
          <div class="flex flex-wrap gap-2">
            <UButton label="Open registration" :to="registrationUrl" target="_blank" rel="noopener noreferrer" icon="i-lucide-external-link" color="primary" />
            <UButton label="Download QR" icon="i-lucide-download" color="neutral" variant="outline" @click="downloadQr" />
            <UButton label="Print QR" icon="i-lucide-printer" color="neutral" variant="outline" @click="printQr" />
            <UButton label="Refresh" icon="i-lucide-refresh-cw" color="neutral" variant="ghost" @click="generateLink" />
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
