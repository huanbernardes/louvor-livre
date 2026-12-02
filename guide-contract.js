// Compartilhado pelo navegador e pelo servidor durante o build.
const guideFields = ['action', 'rhythm', 'neck', 'tone', 'cue'];
const guideDynamics = ['Pausa', 'Suave', 'Média', 'Forte'];
function validGuide(result, count) {
  return Array.isArray(result?.sections) && result.sections.length === count &&
    result.sections.every((row, index) => row?.index === index + 1 &&
      guideDynamics.includes(row.dynamic) &&
      guideFields.every(key => typeof row[key] === 'string' && row[key].trim() && row[key].length <= 500));
}
