import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';
import { getPrescriptionVideoUrl } from './exerciseService';

export async function saveExercisePrescription({
  patientId, patientName, patientPhone, doctorUid, doctorName, centerId, centerName,
  diagnosis, exercises, generalNotes, format,
}) {
  if (!db || !(patientId || centerId)) return;

  await addDoc(collection(db, 'exercise_prescriptions'), {
    patientId: patientId || null,
    patientName: patientName.trim(),
    patientPhone,
    doctorUid: doctorUid || null,
    doctorName: doctorName || 'أخصائي المركز',
    centerId: centerId || null,
    centerName: centerName || 'مركز شافي',
    diagnosis: diagnosis.trim(),
    exercisesCount: exercises.length,
    exercises: exercises.map((exercise) => ({
      id: exercise.id,
      name: exercise.name,
      name_ar: exercise.name_ar || exercise.name,
      muscle_group: exercise.muscle_group || '',
      sets: exercise.prescribedSets || exercise.defaultSets || '',
      reps: exercise.prescribedReps || exercise.defaultReps || '',
      holdTime: exercise.prescribedHoldTime || exercise.defaultHoldTime || '',
      frequency: exercise.prescribedFrequency || exercise.defaultFrequency || '',
      videoUrl: getPrescriptionVideoUrl(exercise),
      notes: exercise.prescribedNotes || '',
      images: exercise.images || [],
    })),
    generalNotes: generalNotes.trim(),
    ...(format === 'pdf' ? { format, sentViaWhatsApp: false } : { sentViaWhatsApp: true }),
    createdAt: serverTimestamp(),
  });
}
