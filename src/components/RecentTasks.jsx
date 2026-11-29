import { useState } from 'react'
import { useNavigate } from 'react-router'
import { recentTasks } from '../data/marketplace'

export default function RecentTasks() {
  const navigate = useNavigate()
  const [selectedTask, setSelectedTask] = useState(null)

  return (
    <>
      <section className="recent-section" id="recent-tasks" aria-labelledby="recent-tasks-title">
        <div className="recent-heading"><h2 id="recent-tasks-title">Recently created tasks</h2></div>
        <div className="recent-grid">
          {recentTasks.map((task) => (
            <article className="recent-card" key={task.title}>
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
                  <img src={task.avatar} alt="" width="32" height="32" />
                  <span className="owner-meta">
                    <strong>{task.name}</strong>
                    <small><img className="country-flag" src={`https://flagcdn.com/${task.countryCode}.svg`} alt="" width="16" height="12" />{task.country}</small>
                  </span>
                </div>
                <button type="button" className="task-details-button" aria-label={`View details for ${task.title}`} onClick={() => setSelectedTask(task)}>
                  View details <span aria-hidden="true">↗</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
      {selectedTask && (
        <div className="task-modal-backdrop" onMouseDown={() => setSelectedTask(null)}>
          <div className="task-modal" role="dialog" aria-modal="true" aria-labelledby="task-modal-title" onMouseDown={(event) => event.stopPropagation()}>
            <button type="button" className="modal-close" aria-label="Close task details" onClick={() => setSelectedTask(null)}>×</button>
            <span className={`category-label ${selectedTask.tone}`}>{selectedTask.category}</span>
            <h2 id="task-modal-title">{selectedTask.title}</h2>
            <p>{selectedTask.description}</p>
            <div className="modal-facts">
              <span><strong>Budget</strong>{selectedTask.budget}</span>
              <span><strong>Date</strong>{selectedTask.date}</span>
              <span><strong>Location</strong>{selectedTask.location}</span>
            </div>
            <div className="task-owner"><img src={selectedTask.avatar} alt="" width="36" height="36" /><span>Posted by {selectedTask.name}</span></div>
            <button type="button" className="offer-button" onClick={() => navigate('/login?role=helper&intent=offer', { state: { offerTask: selectedTask.title } })}>Sign in to send an offer</button>
          </div>
        </div>
      )}
    </>
  )
}
