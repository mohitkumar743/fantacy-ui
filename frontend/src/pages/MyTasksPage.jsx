import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../components/AuthProvider'
import SiteFooter from '../components/SiteFooter'
import SiteHeader from '../components/SiteHeader'
import { authenticatedRequest } from '../lib/api'

const money = (paise) => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: 2,
}).format(Number(paise) / 100)

function TaskList({ title, tasks, kind }) {
  return <section className="my-tasks-group" aria-label={title}>
    <h2>{title} <span>{tasks.length}</span></h2>
    {tasks.length ? <div className="my-tasks-grid">{tasks.map((task) =>
      <article className="my-task-card" key={task.id}>
        <div className="my-task-top"><span>{task.category}</span><strong className={task.status === 'accepted' ? 'is-accepted' : ''}>{task.status === 'accepted' ? 'Accepted' : 'Open'}</strong></div>
        <h3>{task.title || task.description}</h3>
        <p>{task.summary || task.description}</p>
        <div className="my-task-meta"><span>{money(task.budget_paise)} budget</span><span>{task.task_location || 'Remote'}</span></div>
        {kind === 'posted' && task.acceptance && <div className="my-task-acceptance">Accepted by <strong>{task.acceptance.helper_name}</strong></div>}
        {kind === 'accepted' && <div className="my-task-acceptance">Posted by <strong>{task.owner_name}</strong></div>}
      </article>,
    )}</div> : <p className="my-tasks-empty">{kind === 'posted' ? 'You have not posted a task yet.' : 'You have not accepted a task yet.'}</p>}
  </section>
}

export default function MyTasksPage() {
  const { user, loading: authLoading } = useAuth()
  const [tasks, setTasks] = useState({ posted: [], accepted: [] })
  const [isHelper, setIsHelper] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    document.title = 'My tasks | FANTASY'
  }, [])

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      setTasks({ posted: [], accepted: [] })
      setIsHelper(false)
      setLoading(false)
      return
    }
    let active = true
    setLoading(true)
    setError('')
    Promise.all([
      authenticatedRequest('/api/tasks/mine'),
      authenticatedRequest('/api/me'),
    ]).then(([result, account]) => {
      if (!active) return
      setTasks(result)
      setIsHelper(Boolean(account.helperProfile))
    }).catch(() => {
      if (active) setError('Could not load your tasks. Please refresh the page.')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [user, authLoading])

  return <div className="marketplace-page my-tasks-page">
    <SiteHeader />
    <main className="my-tasks-main">
      <div className="my-tasks-heading"><h1>My tasks</h1><p>{loading ? 'Loading your tasks…' : isHelper ? 'Tasks you have accepted as a helper.' : 'Tasks you have posted and who accepted them.'}</p></div>
      {loading ? <p className="my-tasks-empty">Loading tasks…</p>
        : !user ? <div className="my-tasks-empty">Sign in to see your tasks. <Link to="/login?next=%2Fmy-tasks">Sign in</Link></div>
          : error ? <p className="my-tasks-empty" role="alert">{error}</p>
            : isHelper
              ? <TaskList title="Accepted by you" tasks={tasks.accepted} kind="accepted" />
              : <TaskList title="Posted by you" tasks={tasks.posted} kind="posted" />}
      <a className="my-tasks-browse" href="/#recent-tasks">Browse tasks <span aria-hidden="true">→</span></a>
    </main>
    <SiteFooter />
  </div>
}
