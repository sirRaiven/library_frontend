import { nextTick } from "vue";
import { createViewportLoading, registerViewportLoading } from "~/utils/viewport-loading";

/** Preserve local skeletons and coordinate the viewport splash with Nuxt readiness. */
export default defineNuxtPlugin((nuxtApp) => {
  const { isNavigating } = usePageExperience();
  const visible = useState<boolean>("snclibis-viewport-loading", () => true);
  const router = useRouter();
  let mounted = false;
  let routePending = false;
  let booting = true;
  const loading = createViewportLoading((value) => { visible.value = value; }, 150, 12000, () => {
    isNavigating.value = false;
    routePending = false;
    booting = false;
  });
  registerViewportLoading(nuxtApp, loading);
  loading.begin(true);

  function finishWhenReady() {
    if (!mounted || nuxtApp.isHydrating || routePending) return;
    booting = false;
    const ticket = loading.ticket();
    // Mounted page reads can register before the capture window closes.
    void nextTick(() => loading.finish(ticket));
  }
  nuxtApp.hook("app:mounted", () => {
    mounted = true;
    finishWhenReady();
  });
  nuxtApp.hook("app:suspense:resolve", finishWhenReady);
  nuxtApp.hook("page:loading:start", () => {
    if (nuxtApp.isHydrating) return;
    isNavigating.value = true;
    routePending = true;
    if (!booting) loading.begin();
  });
  nuxtApp.hook("page:loading:end", () => {
    isNavigating.value = false;
    routePending = false;
    finishWhenReady();
  });
  function release() {
    isNavigating.value = false;
    routePending = false;
    booting = false;
    loading.stop();
  }
  nuxtApp.hook("app:error", release);
  router.onError(release);
  router.afterEach((_to, _from, failure) => {
    if (failure) release();
  });
});
