import { Alert } from 'react-native';
import * as Print from 'expo-print';
import { formatCurrency, STATUS_INFO } from '../../lib/utils';

export const allStatuses = { id: 'all', label: 'كل الحالات' };
export const appointmentStatuses = Object.entries(STATUS_INFO).map(([id, info]) => ({ id, label: info.label }));
export const allDoctors = { id: 'all', label: 'جميع الأخصائيين' };

export const doctorOptions = doctors => doctors.map(doctor => ({
  id: doctor.uid || doctor.id, label: doctor.name_ar || doctor.name,
}));

export const roomOptions = rooms => rooms.map(room => ({
  id: room.name, label: room.type ? `${room.name} · ${room.type}` : room.name,
}));

export const packageOptions = packages => packages.map(item => ({
  id: item.id, label: `${item.name} · ${item.sessionsCount} جلسة · ${formatCurrency(item.price)}`,
}));

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[character]));
}

export async function printReport({ title, center, date, sections }) {
  const body = sections.map(({ label, columns, rows }) => `
    ${label ? `<h2>${escapeHtml(label)}</h2>` : ''}
    <table>
      ${columns ? `<thead><tr>${columns.map(value => `<th>${escapeHtml(value)}</th>`).join('')}</tr></thead>` : ''}
      <tbody>${rows.map(row => `<tr>${row.map(value => `<td>${escapeHtml(value)}</td>`).join('')}</tr>`).join('')}</tbody>
    </table>`).join('');
  try {
    await Print.printAsync({ html: `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
      <style>@page{margin:14mm} body{font:13px/1.5 sans-serif;color:#1e1932}
      table{width:100%;border-collapse:collapse} th,td{text-align:right;border-bottom:1px solid #ddd;padding:8px}
      thead{display:table-header-group} tr{break-inside:avoid} h2{font-size:16px;margin-top:20px}</style>
      </head><body><h1>${escapeHtml(title)}</h1><p>${escapeHtml(center)} · ${escapeHtml(date)}</p>${body}</body></html>` });
  } catch (error) {
    if (!/cancel|did not complete/i.test(error?.message || '')) Alert.alert('الطباعة', 'تعذّرت الطباعة على هذا الجهاز.');
  }
}
