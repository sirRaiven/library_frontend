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

  async function uploadPhoto(file: File) {
    const payload = new FormData();
    payload.append("files", file);
    await auth.authFetch<{ data: LibrarianAccountProfile }>("/api/librarian-account/photo", {
      method: "POST",
      body: payload,
    });
    await refresh();
  }

  async function removePhoto() {
    await auth.authFetch<{ data: LibrarianAccountProfile }>("/api/librarian-account/photo", {
      method: "DELETE",
    });
    await refresh();
  }

  return { profile, loading, error, refresh, reset, uploadPhoto, removePhoto };
}
