export const fallbackAvatars = [
  { src: '/avatars/member-1.jpg', alt: 'Sample community member 1' },
  { src: '/avatars/member-2.jpg', alt: 'Sample community member 2' },
  { src: '/avatars/member-3.jpg', alt: 'Sample community member 3' },
]

export const taskExamples = [
  'Help me plan a weekend trip to Jaipur...',
  'Design a logo for my small business...',
  'Pick up and deliver a parcel nearby...',
  'Fix a checkout issue on my website...',
  'Photograph my birthday celebration...',
  'Tutor me in mathematics this weekend...',
  'Help decorate for a family event...',
  'Research the best laptops under ₹50,000...',
  'Assemble a new desk in my home...',
  'Translate a document into Hindi...',
]

export const recentTasks = [
  {
    category: 'Travel', tone: 'travel', title: 'Local guide for a family trip to Jaipur',
    description: 'Looking for someone who knows the city well and can help us explore the best places over a weekend.',
    budget: '₹5,000', date: '12–14 Dec', location: 'Jaipur', name: 'Aarav Sharma', country: 'India', countryCode: 'in', avatar: '/avatars/member-1.jpg', posted: '12 min ago',
  },
  {
    category: 'Design', tone: 'design', title: 'A fresh logo for my small business',
    description: 'I need a clean, memorable logo and a few color options for a new local brand.',
    budget: '₹1,500', date: 'By 10 Dec', location: 'Remote', name: 'Priya Patel', country: 'United Kingdom', countryCode: 'gb', avatar: '/avatars/member-2.jpg', posted: '28 min ago',
  },
  {
    category: 'Technology', tone: 'technology', title: 'Fix a checkout issue on my website',
    description: 'The checkout button is not completing orders. Need help finding and fixing the issue.',
    budget: '₹3,500', date: 'Flexible', location: 'Remote', name: 'Arjun Mehta', country: 'United States', countryCode: 'us', avatar: '/avatars/member-3.jpg', posted: '45 min ago',
  },
]

export const howItWorks = {
  need: [
    { title: 'Describe and sign in', description: 'Set your task, budget, and date. Sign in when you’re ready to post.' },
    { title: 'Post and compare', description: 'Pay the ₹100 posting fee toward your budget, then compare offers.' },
    { title: 'Choose and fund', description: 'Accept an offer and fund the work. The planned flow releases payment after completion is confirmed.' },
  ],
  give: [
    { title: 'Create an account', description: 'Sign up with Google or email to begin your helper profile.' },
    { title: 'Complete onboarding', description: 'Provide individual or business verification and pay the setup fee.' },
    { title: 'Offer and complete', description: 'Send an offer, start after the owner funds the task, and receive payment after completion.' },
  ],
}

export const benefits = [
  { title: 'You choose who helps', description: 'The ₹100 posting fee counts toward your budget. Compare offers, then fund the work after choosing a helper.' },
  { title: 'Helpers complete onboarding', description: 'Individual or business checks are part of the planned helper sign-up flow.' },
  { title: 'Payment follows the work', description: 'The planned flow holds the funded task payment until completion is confirmed, then releases it to the helper.' },
]

export const helpers = [
  { name: 'Aarav Sharma', email: 'aarav.sharma@example.com', image: '/avatars/member-1.jpg' },
  { name: 'Priya Patel', email: 'priya.patel@example.com', image: '/avatars/member-2.jpg' },
  { name: 'Arjun Mehta', email: 'arjun.mehta@example.com', image: '/avatars/member-3.jpg' },
  { name: 'Ananya Singh', email: 'ananya.singh@example.com', image: '/avatars/member-2.jpg' },
]
