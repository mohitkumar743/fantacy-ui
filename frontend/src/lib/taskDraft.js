const draftKey = 'fantasy.taskDraft'
const previousDraftKey = 'fantacy.taskDraft'

export function readTaskDraft() {
  try {
    return JSON.parse(sessionStorage.getItem(draftKey) || sessionStorage.getItem(previousDraftKey) || 'null')
  } catch {
    return null
  }
}

export function saveTaskDraft(draft) {
  sessionStorage.setItem(draftKey, JSON.stringify(draft))
  sessionStorage.removeItem(previousDraftKey)
}

export function clearTaskDraft() {
  sessionStorage.removeItem(draftKey)
  sessionStorage.removeItem(previousDraftKey)
}
