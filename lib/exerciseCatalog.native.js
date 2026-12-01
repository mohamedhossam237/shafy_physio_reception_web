import catalog from '../public/data/exercises_db.json';

export async function loadLocalExerciseCatalog() {
  return catalog;
}
