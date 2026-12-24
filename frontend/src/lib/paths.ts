/** Every GET the pages use. A path that ends with / stands for all answers under it, see refresh() in store.ts. */
export const PATH = {
  me: '/api/profiles/me',
  terms: '/api/profiles/terms',
  students: '/api/profiles/students',
  /** Writes one row to profile_access_log each time, so it is only asked for on a click. */
  student: (id: number) => `/api/profiles/students/${id}`,
  snapshots: (id: number) => `/api/profiles/snapshots/${id}`,
  allSnapshots: '/api/profiles/snapshots/',
  myRecommendations: '/api/recommendations/my',
  recommendations: (id: number) => `/api/recommendations/student/${id}`,
  allRecommendations: '/api/recommendations/student/',
  rules: '/api/recommendations/rules',
  funnel: '/api/recommendations/funnel',
  catalog: '/api/tags/catalog',
  reviews: '/api/tags/reviews/pending',
  policies: '/api/privacy/policies',
  mentors: '/api/privacy/mentors',
  visits: '/api/privacy/access-logs',
  mentor: '/api/mentor/overview',
  observatory: '/api/observatory/summary',
};
