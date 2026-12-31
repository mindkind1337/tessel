// The sidebar's Markdown files are read one project after the other
// (ProjectDocs.vue): with many projects, a start never runs them all at once.
let last = Promise.resolve()
export function queueDocs(job) {
  const run = last.then(job)
  last = run.then(
    () => {},
    () => {}
  )
  return run
}
