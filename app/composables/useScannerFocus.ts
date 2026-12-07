import { onBeforeUnmount, onMounted, watch } from 'vue';
import { usePageExperience } from './usePageExperience';
import { createScannerFocusController, type ScannerFocusOptions } from '~/utils/scanner-focus';

/** Wait for the route skeleton and active workspace before focusing a scanner. */
export function useScannerFocus(options: ScannerFocusOptions) {
  const { isNavigating } = usePageExperience();
  let controller: ReturnType<typeof createScannerFocusController> | undefined;
  onMounted(() => {
    controller = createScannerFocusController({
      ...options,
      ready: () => !isNavigating.value && options.ready(),
    }, document);
    if (options.active()) controller.request();
  });
  watch(options.active, (active) => {
    if (active) controller?.request();
    else controller?.invalidate();
  }, { flush: 'post' });
  watch([isNavigating, options.ready], () => controller?.readinessChanged(), { flush: 'post' });
  onBeforeUnmount(() => controller?.dispose());
  return {
    capture: () => controller?.capture(),
    request: (ticket?: number, id?: string) => controller?.request(ticket, id),
  };
}
