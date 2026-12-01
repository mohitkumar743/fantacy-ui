import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { DayPicker } from '@daypicker/react'
import { helpers, taskExamples } from '../data/marketplace'
import { clearTaskDraft, readTaskDraft, saveTaskDraft } from '../lib/taskDraft'
import { authenticatedRequest } from '../lib/api'
import { getVisitorCountryCode } from '../lib/visitorCountry'
import { loadRazorpayCheckout, openRazorpayCheckout } from '../lib/razorpayCheckout'
import { useAuth } from './AuthProvider'
import TaskPaymentDialog from './TaskPaymentDialog'

const formatDate = (date) => date.toLocaleDateString('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

const dateForApi = (date) => date
  ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  : null

export default function TaskComposer() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [paymentStep, setPaymentStep] = useState('closed')
  const [paymentError, setPaymentError] = useState('')
  const [paymentMode, setPaymentMode] = useState(null)
  const savedDraft = readTaskDraft()
  const [taskDescription, setTaskDescription] = useState(savedDraft?.description || '')
  const [budget, setBudget] = useState(savedDraft?.budget || '')
  const [schedule, setSchedule] = useState(savedDraft?.schedule || 'flexible')
  const [dueDate, setDueDate] = useState(savedDraft?.dueDate ? new Date(savedDraft.dueDate) : undefined)
  const [dateRange, setDateRange] = useState(savedDraft?.dateRange ? {
    from: savedDraft.dateRange.from ? new Date(savedDraft.dateRange.from) : undefined,
    to: savedDraft.dateRange.to ? new Date(savedDraft.dateRange.to) : undefined,
  } : undefined)
  const [selectedHelper, setSelectedHelper] = useState(savedDraft?.helper || null)
  const [helperQuery, setHelperQuery] = useState('')
  const [helperMenuOpen, setHelperMenuOpen] = useState(false)
  const [dueCalendarOpen, setDueCalendarOpen] = useState(false)
  const [rangeCalendarOpen, setRangeCalendarOpen] = useState(false)
  const [exampleIndex, setExampleIndex] = useState(0)
  const [placeholderText, setPlaceholderText] = useState('')
  const [deletingExample, setDeletingExample] = useState(false)
  const duePickerRef = useRef(null)
  const rangePickerRef = useRef(null)
  const pendingPayment = useRef(null)

  useEffect(() => {
    fetch('/api/payment-config')
      .then((response) => response.ok ? response.json() : null)
      .then((config) => { if (config?.mode) setPaymentMode(config.mode) })
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPlaceholderText(taskExamples[0])
      return
    }

    const example = taskExamples[exampleIndex]
    let delay = deletingExample ? 28 : 55
    if (!deletingExample && placeholderText.length === example.length) delay = 1900
    if (deletingExample && placeholderText.length === 0) delay = 350

    const timer = window.setTimeout(() => {
      if (!deletingExample && placeholderText.length === example.length) {
        setDeletingExample(true)
      } else if (deletingExample && placeholderText.length === 0) {
        setExampleIndex((index) => (index + 1) % taskExamples.length)
        setDeletingExample(false)
      } else {
        setPlaceholderText(example.slice(0, placeholderText.length + (deletingExample ? -1 : 1)))
      }
    }, delay)

    return () => window.clearTimeout(timer)
  }, [exampleIndex, placeholderText, deletingExample])

  useEffect(() => {
    if (!rangeCalendarOpen) return
    const closeOnOutsideClick = (event) => {
      if (!rangePickerRef.current?.contains(event.target)) setRangeCalendarOpen(false)
    }
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setRangeCalendarOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [rangeCalendarOpen])

  useEffect(() => {
    if (!dueCalendarOpen) return
    const closeOnOutsideClick = (event) => {
      if (!duePickerRef.current?.contains(event.target)) setDueCalendarOpen(false)
    }
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setDueCalendarOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [dueCalendarOpen])

  const filteredHelpers = helpers.filter((helper) =>
    `${helper.name} ${helper.email}`.toLowerCase().includes(helperQuery.toLowerCase()))
  const rangeText = dateRange?.from
    ? `${formatDate(dateRange.from)}${dateRange.to ? ` – ${formatDate(dateRange.to)}` : ' – Select end date'}`
    : 'Pick a date range'
  const canCreate = taskDescription.trim().length >= 10 && Number(budget) > 100 &&
    (schedule === 'flexible' ||
      (schedule === 'due-date' && dueDate) ||
      (schedule === 'date-range' && dateRange?.from && dateRange?.to))

  const helperPicker = (
    <div className="form-field helper-field">
      <label className="field-label" htmlFor="known-helper">
        Choose a known helper <span className="optional-label">Optional</span>
      </label>
      {selectedHelper ? (
        <div className="selected-helper form-control" id="known-helper">
          <img src={selectedHelper.image} alt="" />
          <span>{selectedHelper.name}</span>
          <button type="button" className="remove-helper" aria-label={`Remove ${selectedHelper.name}`} onClick={() => { setSelectedHelper(null); setHelperQuery(''); setHelperMenuOpen(false) }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5 19 19M19 5 5 19" /></svg>
          </button>
        </div>
      ) : (
        <input id="known-helper" className={`form-control${helperMenuOpen ? ' helper-input-open' : ''}`} value={helperQuery} placeholder="Search helper name or email" onFocus={() => { setHelperQuery(''); setHelperMenuOpen(true) }} onChange={(event) => setHelperQuery(event.target.value)} onBlur={() => window.setTimeout(() => setHelperMenuOpen(false), 140)} />
      )}
      {!selectedHelper && helperMenuOpen && (
        <ul className="helper-options">
          {filteredHelpers.length ? filteredHelpers.map((helper) => (
            <li key={helper.email}>
              <button className="helper-option" type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => { setSelectedHelper(helper); setHelperQuery(''); setHelperMenuOpen(false) }}>
                <img src={helper.image} alt="" />
                <span><strong>{helper.name}</strong><small>{helper.email}</small></span>
              </button>
            </li>
          )) : <li className="no-helper-match">No helpers found</li>}
        </ul>
      )}
    </div>
  )

  const handleSubmit = (event) => {
    event.preventDefault()
    saveTaskDraft({ description: taskDescription, budget, schedule, dueDate, dateRange, helper: selectedHelper })
    if (!user) {
      navigate('/login', { state: { fromTask: true } })
      return
    }
    setPaymentError('')
    setPaymentStep('ready')
  }

  const handleProceed = async () => {
    if (paymentStep !== 'ready') return
    setPaymentStep('processing')
    setPaymentError('')
    try {
      let checkoutResult = pendingPayment.current
      if (!checkoutResult) {
        const countryCode = await getVisitorCountryCode()
        const { order } = await authenticatedRequest('/api/task-payment-orders', {
          method: 'POST',
          body: JSON.stringify({
            description: taskDescription.trim(),
            budgetRupees: Number(budget),
            schedule,
            dueDate: schedule === 'due-date' ? dateForApi(dueDate) : null,
            startDate: schedule === 'date-range' ? dateForApi(dateRange?.from) : null,
            endDate: schedule === 'date-range' ? dateForApi(dateRange?.to) : null,
            preferredHelperName: selectedHelper?.name || null,
            countryCode,
          }),
        })
        setPaymentMode(order.mode)
        await loadRazorpayCheckout()
        setPaymentStep('checkout')
        const response = await openRazorpayCheckout(order, user?.email)
        checkoutResult = { intentId: order.intentId, ...response }
        pendingPayment.current = checkoutResult
        setPaymentStep('processing')
      }
      const result = await authenticatedRequest(`/api/task-payment-orders/${checkoutResult.intentId}/confirm`, {
        method: 'POST',
        body: JSON.stringify({ paymentId: checkoutResult.paymentId, signature: checkoutResult.signature }),
      })
      pendingPayment.current = null
      clearTaskDraft()
      window.dispatchEvent(new CustomEvent('fantasy:task-created', { detail: result.task }))
      setPaymentStep('success')
    } catch (error) {
      setPaymentError(error?.message || 'Could not publish the task. Please try again.')
      setPaymentStep('ready')
    }
  }

  const closePayment = () => {
    if (paymentStep === 'processing' || paymentStep === 'checkout') return
    if (paymentStep === 'success') {
      setTaskDescription('')
      setBudget('')
      setSchedule('flexible')
      setDueDate(undefined)
      setDateRange(undefined)
      setSelectedHelper(null)
      pendingPayment.current = null
    }
    setPaymentStep('closed')
  }

  const viewTask = () => {
    closePayment()
    document.getElementById('recent-tasks')?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <section id="talent" className="search-panel">
      <div className="search-heading"><h2>Create new task</h2></div>
      <form id="task-form" className="task-form" onSubmit={handleSubmit}>
        <textarea id="task-description" className="task-description" placeholder={`e.g. ${placeholderText}`} rows={3} value={taskDescription} onChange={(event) => setTaskDescription(event.target.value)} />

        {taskDescription.trim() && (
          <div className="form-row reveal-field">
            <label className="form-field">
              <span className="field-label">Set your budget</span>
              <span className="input-with-prefix">
                <span>₹</span>
                <input type="number" min="100.01" step="0.01" placeholder="Enter your budget" value={budget} onChange={(event) => setBudget(event.target.value)} onKeyDown={(event) => { if (event.key === 'ArrowUp' || event.key === 'ArrowDown') event.preventDefault() }} onWheel={(event) => event.currentTarget.blur()} />
              </span>
            </label>
            <label className="form-field">
              <span className="field-label">Choose your date</span>
              <select className="form-control" value={schedule} onChange={(event) => { setSchedule(event.target.value); setDueDate(undefined); setDateRange(undefined); setRangeCalendarOpen(false); setDueCalendarOpen(false) }}>
                <option value="flexible">Flexible</option>
                <option value="due-date">Choose a due date</option>
                <option value="date-range">Choose from and to dates</option>
              </select>
            </label>
          </div>
        )}

        {Number(budget) > 0 && schedule === 'due-date' && (
          <div className="form-row due-helper-row date-field">
            <div className="range-picker" ref={duePickerRef}>
              <span className="field-label">Due date</span>
              <button type="button" className={`range-trigger${dueDate ? ' has-date' : ''}`} aria-expanded={dueCalendarOpen} aria-controls="due-calendar-popover" onClick={() => setDueCalendarOpen((open) => !open)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4M17 3v4M3 10h18" /></svg>
                <span>{dueDate ? formatDate(dueDate) : 'Pick a due date'}</span>
              </button>
              {dueCalendarOpen && <div id="due-calendar-popover" className="range-calendar" role="dialog" aria-label="Select a due date">
                <DayPicker mode="single" selected={dueDate} onSelect={(date) => { setDueDate(date); if (date) setDueCalendarOpen(false) }} />
              </div>}
            </div>
            {helperPicker}
          </div>
        )}

        {Number(budget) > 0 && schedule === 'date-range' && (
          <div className="form-row range-helper-row date-field">
            <div className="range-picker" ref={rangePickerRef}>
              <span className="field-label">Date range</span>
              <button type="button" className={`range-trigger${dateRange?.from ? ' has-date' : ''}`} aria-expanded={rangeCalendarOpen} aria-controls="range-calendar-popover" onClick={() => setRangeCalendarOpen((open) => !open)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4M17 3v4M3 10h18" /></svg>
                <span>{rangeText}</span>
              </button>
              {rangeCalendarOpen && <div id="range-calendar-popover" className="range-calendar" role="dialog" aria-label="Select start and end dates">
                <DayPicker mode="range" min={1} resetOnSelect selected={dateRange} onSelect={(nextRange) => { setDateRange(nextRange); if (nextRange?.from && nextRange?.to) setRangeCalendarOpen(false) }} />
                <p className="range-hint">{dateRange?.from && !dateRange?.to ? 'Select an end date' : 'Select a start date, then an end date'}</p>
              </div>}
            </div>
            {helperPicker}
          </div>
        )}

        {Number(budget) > 0 && schedule === 'flexible' && <div className="reveal-field">{helperPicker}</div>}
        <button className="create-task-button bottom-submit" type="submit" disabled={!canCreate}>Create task <span>→</span></button>
        {taskDescription.trim() && taskDescription.trim().length < 10 && <p className="task-draft-note">Add a little more detail (at least 10 characters).</p>}
        {budget && Number(budget) <= 100 && <p className="task-draft-note">Budget must be more than ₹100 because it includes the posting fee.</p>}
      </form>
      <TaskPaymentDialog step={paymentStep} budget={budget} mode={paymentMode} error={paymentError} retryVerification={Boolean(pendingPayment.current)} onClose={closePayment} onProceed={handleProceed} onViewTask={viewTask} />
    </section>
  )
}
