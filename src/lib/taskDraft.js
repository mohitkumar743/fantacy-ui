const draftKey = 'fantacy.taskDraft'

export function readTaskDraft() {
  try {
    return JSON.parse(sessionStorage.getItem(draftKey) || 'null')
  } catch {
    return null
  }
}

export function saveTaskDraft(draft) {
  sessionStorage.setItem(draftKey, JSON.stringify(draft))
}
