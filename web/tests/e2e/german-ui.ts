/** Browser storage in which the learner has already chosen German. */
export const germanUi = (origin: string) => ({
  cookies: [],
  origins: [{ origin, localStorage: [{ name: "neurolearn.locale", value: "de" }] }],
});
