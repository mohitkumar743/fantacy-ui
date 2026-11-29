import { useEffect } from 'react'
import Hero from '../components/Hero'
import HowItWorks from '../components/HowItWorks'
import RecentTasks from '../components/RecentTasks'
import SiteFooter from '../components/SiteFooter'
import SiteHeader from '../components/SiteHeader'
import TaskComposer from '../components/TaskComposer'
import WhyFantacy from '../components/WhyFantacy'

export default function HomePage() {
  useEffect(() => {
    document.title = 'FANTACY — Find someone who can help'
  }, [])

  return (
    <div className="marketplace-page">
      <SiteHeader />
      <main>
        <Hero />
        <TaskComposer />
        <RecentTasks />
        <HowItWorks />
        <WhyFantacy />
      </main>
      <SiteFooter />
    </div>
  )
}
