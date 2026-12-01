export async function loadLocalExerciseCatalog() {
  const response = await fetch('/data/exercises_db.json');
  return response.ok ? response.json() : null;
}
