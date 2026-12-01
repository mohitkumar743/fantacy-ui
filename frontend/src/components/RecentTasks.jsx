import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { authenticatedRequest } from '../lib/api'
import { getVisitorCountryCode, rememberVisitorCountryCode } from '../lib/visitorCountry'
import { useAuth } from './AuthProvider'

const rupees = (paise) => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: 2,
}).format(Number(paise) / 100)

const shortDate = (value) => new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', {
  day: 'numeric', month: 'short',
})

const countryNames = new Intl.DisplayNames(['en'], { type: 'region' })

const fromDatabase = (task) => ({
  id: task.id,
  ownerId: task.owner_id,
  status: task.status,
  category: task.category,
  tone: task.category.toLowerCase(),
  title: task.title || (task.description.length > 72 ? `${task.description.slice(0, 72).trimEnd()}…` : task.description),
  description: task.summary || task.description,
  originalDescription: task.description,
  budget: rupees(task.budget_paise),
  date: task.schedule === 'due-date' ? `By ${shortDate(task.due_date)}`
    : task.schedule === 'date-range' ? `${shortDate(task.start_date)}–${shortDate(task.end_date)}` : 'Flexible',
  location: task.task_location || 'Remote',
  name: task.owner_name,
  countryCode: task.owner_country_code?.toLowerCase() || null,
  country: task.owner_country_code ? countryNames.of(task.owner_country_code) : null,
  posted: task.status === 'accepted' ? 'Accepted' : 'New',
  paymentMode: task.payment_mode,
})

export default function RecentTasks() {
  const navigate = useNavigate()
  const location = useLocation()
  const { user } = useAuth()
  const [selectedTask, setSelectedTask] = useState(null)
  const [liveTasks, setLiveTasks] = useState([])
  const [tasksLoading, setTasksLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [accepting, setAccepting] = useState(false)
  const [acceptError, setAcceptError] = useState('')
  const [acceptNotice, setAcceptNotice] = useState('')

  useEffect(() => {
    let active = true
    setTasksLoading(true)
    setLoadError(false)
    const loadTasks = async () => {
      if (user) {
        const result = await authenticatedRequest('/api/me/country', { method: 'POST' }).catch(() => null)
        if (result?.countryCode) {
          rememberVisitorCountryCode(result.countryCode)
        } else {
          const countryCode = await getVisitorCountryCode()
          if (countryCode) {
            await authenticatedRequest('/api/me/country', {
              method: 'POST',
              body: JSON.stringify({ countryCode }),
            }).catch(() => null)
          }
        }
      }
      const response = await fetch('/api/tasks/recent')
      if (!response.ok) throw new Error('Could not load tasks')
      const { tasks } = await response.json()
      if (!active) return
      setLiveTasks(tasks.map(fromDatabase))
    }
    loadTasks().catch(() => { if (active) setLoadError(true) })
      .finally(() => { if (active) setTasksLoading(false) })

    const onTaskCreated = (event) => {
      const task = fromDatabase(event.detail)
      setLiveTasks((current) => [task, ...current.filter((item) => item.id !== task.id)].slice(0, 12))
    }
    window.addEventListener('fantasy:task-created', onTaskCreated)
    return () => {
      active = false
      window.removeEventListener('fantasy:task-created', onTaskCreated)
    }
  }, [user])

  useEffect(() => {
    const taskId = new URLSearchParams(location.search).get('task')
    const task = taskId && liveTasks.find((item) => item.id === taskId)
    if (task) setSelectedTask(task)
  }, [location.search, liveTasks])

  const openTask = (task) => {
    setAcceptError('')
    setAcceptNotice('')
    setSelectedTask(task)
  }

  const acceptTask = async () => {
    if (!selectedTask || accepting) return
    if (!user) {
      navigate(`/login?role=helper&intent=accept&task=${selectedTask.id}`, { state: { offerTask: selectedTask.title } })
      return
    }
    setAccepting(true)
    setAcceptError('')
    try {
      await authenticatedRequest(`/api/tasks/${selectedTask.id}/accept`, { method: 'POST' })
      setLiveTasks((current) => current.map((task) => task.id === selectedTask.id ? { ...task, status: 'accepted', posted: 'Accepted' } : task))
      setSelectedTask((current) => ({ ...current, status: 'accepted', posted: 'Accepted' }))
      setAcceptNotice('Task accepted for this demo. You can see it in My tasks.')
    } catch (error) {
      if (error.code === 'helper_setup_required') {
        navigate(`/login?role=helper&mode=onboarding&task=${selectedTask.id}`, { state: { offerTask: selectedTask.title } })
        return
      }
      if (error.code === 'already_accepted') {
        setLiveTasks((current) => current.map((task) => task.id === selectedTask.id ? { ...task, status: 'accepted', posted: 'Accepted' } : task))
        setSelectedTask((current) => ({ ...current, status: 'accepted', posted: 'Accepted' }))
      }
      setAcceptError(error.message || 'Could not accept this task. Please try again.')
    } finally {
      setAccepting(false)
    }
  }

  return (
    <>
      <section className="recent-section" id="recent-tasks" aria-labelledby="recent-tasks-title">
        <div className="recent-heading"><h2 id="recent-tasks-title">Recently created tasks</h2></div>
        {tasksLoading && !liveTasks.length && <p className="recent-empty">Loading tasks…</p>}
        {!tasksLoading && loadError && !liveTasks.length && <p className="recent-empty">Could not load tasks right now. Please refresh the page.</p>}
        {!tasksLoading && !loadError && !liveTasks.length && <div className="recent-empty"><p>No tasks yet.</p><a href="#talent">Create the first task →</a></div>}
        {liveTasks.length > 0 && <div className="recent-grid">
          {liveTasks.map((task) => (
            <article className="recent-card" key={task.id}>
              <div className="recent-card-top">
                <span className={`category-label ${task.tone}`}>{task.category}</span>
                <span className="posted-time">{task.posted}</span>
              </div>
              <h3>{task.title}</h3>
              <p className="task-summary">{task.description}</p>
              <div className="task-facts">
                <span className="budget-fact">{task.budget} <small>budget</small></span>
                <span>{task.date}</span>
                <span>{task.location}</span>
              </div>
              <div className="recent-card-footer">
                <div className="task-owner">
                  {task.avatar ? <img src={task.avatar} alt="" width="32" height="32" /> : <span className="owner-initials" aria-hidden="true">{task.name.slice(0, 1).toUpperCase()}</span>}
                  <span className="owner-meta">
                    <strong>{task.name}</strong>
                    <small>{task.countryCode && <img className="country-flag" src={`https://flagcdn.com/${task.countryCode}.svg`} alt="" width="16" height="12" />}{task.country || 'Country unavailable'}</small>
                  </span>
                </div>
                <button type="button" className="task-details-button" aria-label={`View details for ${task.title}`} onClick={() => openTask(task)}>
                  View details <span aria-hidden="true">↗</span>
                </button>
              </div>
            </article>
          ))}
        </div>}
      </section>
      {selectedTask && (
        <div className="task-modal-backdrop" onMouseDown={() => setSelectedTask(null)}>
          <div className="task-modal" role="dialog" aria-modal="true" aria-labelledby="task-modal-title" onMouseDown={(event) => event.stopPropagation()}>
            <button type="button" className="modal-close" aria-label="Close task details" onClick={() => setSelectedTask(null)}>×</button>
            <span className={`category-label ${selectedTask.tone}`}>{selectedTask.category}</span>
            <h2 id="task-modal-title">{selectedTask.title}</h2>
            <p>{selectedTask.originalDescription}</p>
            {selectedTask.paymentMode === 'demo' && <p className="demo-task-note">Demo payment only; no real money was charged. The ₹100 posting fee is included in this budget.</p>}
            <div className="modal-facts">
              <span><strong>Budget</strong>{selectedTask.budget}</span>
              <span><strong>Date</strong>{selectedTask.date}</span>
              <span><strong>Location</strong>{selectedTask.location}</span>
            </div>
            <div className="task-owner">{selectedTask.avatar ? <img src={selectedTask.avatar} alt="" width="36" height="36" /> : <span className="owner-initials" aria-hidden="true">{selectedTask.name.slice(0, 1).toUpperCase()}</span>}<span>Posted by {selectedTask.name}</span></div>
            {acceptNotice && <p className="accept-notice" role="status">{acceptNotice} <Link to="/my-tasks">View My tasks</Link></p>}
            {acceptError && <p className="accept-error" role="alert">{acceptError}</p>}
            <button type="button" className="offer-button" disabled={accepting || selectedTask.status === 'accepted' || selectedTask.ownerId === user?.id} onClick={acceptTask}>
              {accepting ? 'Accepting…' : selectedTask.status === 'accepted' ? 'Already accepted' : selectedTask.ownerId === user?.id ? 'Your task' : user ? 'Accept task' : 'Sign in to accept task'}
            </button>
          </div>
        </div>
      )}
    </>
  )
}
