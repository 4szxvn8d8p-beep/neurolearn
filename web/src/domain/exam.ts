/** Kinds of tests in US schools. AP Exams exist only in high school. */
export const EXAM_TYPES = ["quiz", "unit_test", "midterm", "final", "ap_exam"] as const;
export type ExamType = (typeof EXAM_TYPES)[number];
