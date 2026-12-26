// Only the newest read may draw. Switching wallet or tapping Refresh starts a new one; answers to older
// ones, however late they arrive, are dropped.
export function latestOnly() {
  let run = 0;
  return {
    /** Returns "am I still the newest?" */
    start: (): (() => boolean) => {
      const mine = ++run;
      return () => mine === run;
    },
    cancel: (): void => void run++,
  };
}
