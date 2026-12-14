export interface LibrarianAccountProfile {
  accountId: number;
  fullName: string;
  username: string;
  accountEmail: string;
  employeeNo: string | null;
  email: string | null;
  contactNo: string | null;
  position: string | null;
  status: string;
  photoUrl: string | null;
}

export function useLibrarianAccount() {
  const auth = useAuth();
  const record = useState<LibrarianAccountProfile | null>("librarian-own-account", () => null);
  const loading = useState("librarian-own-account-loading", () => false);
  const error = useState("librarian-own-account-error", () => "");
  const generation = useState("librarian-own-account-generation", () => 0);
  const profile = computed(() => auth.isLibrarian.value && record.value?.accountId === auth.user.value?.id ? record.value : null);

  function reset() {
    generation.value++;
    record.value = null;
    loading.value = false;
    error.value = "";
  }

  async function refresh() {
    const owner = auth.user.value?.id;
    if (!owner || !auth.isLibrarian.value || loading.value) return;
    const request = ++generation.value;
    loading.value = true;
    error.value = "";
    try {
      const response = await auth.authFetch<{ data: LibrarianAccountProfile }>("/api/librarian-account/profile", { cache: "no-store" });
      if (generation.value !== request || auth.user.value?.id !== owner) return;
      if (response.data?.accountId !== owner) throw new Error("Account information could not be verified.");
      record.value = response.data;
    } catch (caught) {
      if (generation.value === request && auth.user.value?.id === owner) {
        record.value = null;
        error.value = auth.getErrorMessage(caught);
      }
    } finally {
      if (generation.value === request) loading.value = false;
    }
  }

  async function changePhoto(method: "POST" | "DELETE", body?: FormData) {
    const owner = auth.user.value?.id;
    if (!owner || !auth.isLibrarian.value) throw new Error("Sign in again to update your photo.");
    const response = await auth.authFetch<{ data: LibrarianAccountProfile }>("/api/librarian-account/photo", { method, body });
    if (auth.user.value?.id !== owner || !auth.isLibrarian.value || response.data?.accountId !== owner) {
      throw new Error("Your sign-in changed. Please try again.");
    }
    if (method === "POST" && !response.data.photoUrl) throw new Error("The saved photo is unavailable.");
    if (method === "DELETE" && response.data.photoUrl) throw new Error("The photo could not be removed.");
    // Invalidate an older profile read and publish the server-confirmed record to all account avatars.
    generation.value++;
    record.value = response.data;
    loading.value = false;
    error.value = "";
  }

  async function uploadPhoto(file: File) {
    const payload = new FormData();
    payload.append("files", file, file.name);
    await changePhoto("POST", payload);
  }

  async function removePhoto() { await changePhoto("DELETE"); }

  return { profile, loading, error, refresh, reset, uploadPhoto, removePhoto };
}
