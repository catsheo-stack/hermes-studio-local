export function formatRole(role) {
  if (!role) return '';
  return role.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

export function formatPersona(persona) {
  if (!persona) return '';
  return persona.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

export function formatWorkflowType(type) {
  if (!type) return '';
  return type.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

export function formatStage(stage) {
  if (!stage) return stage;
  return stage.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

export function truncate(str, len = 80) {
  if (!str) return '';
  return str.length > len ? str.substring(0, len) + '…' : str;
}