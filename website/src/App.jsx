import React from 'react'
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import Navbar from './components/Navbar.jsx'
import Hero from './components/Hero.jsx'
import HowItWorks from './components/HowItWorks.jsx'
import Services from './components/Services.jsx'
import WhyChoose from './components/WhyChoose.jsx'
import ForProviders from './components/ForProviders.jsx'
import About from './components/About.jsx'
import DeleteAccount from './pages/DeleteAccount.jsx'
import FAQ from './components/FAQ.jsx'
import Contact from './components/Contact.jsx'
import Footer from './components/Footer.jsx'
import PrivacyPolicy from './pages/PrivacyPolicy.jsx'
import TermsOfService from './pages/TermsOfService.jsx'
import CookiePolicy from './pages/CookiePolicy.jsx'
import LegalInfo from './pages/LegalInfo.jsx'
import PaymentTerms from './pages/PaymentTerms.jsx'
import FounderPage from './pages/FounderPage.jsx'
import AppDownload from './pages/AppDownload.jsx'
import BIMILogo from './pages/BIMILogo.jsx'
import NotFound from './pages/NotFound.jsx'
import SharedJob from './pages/SharedJob.jsx'

// SEO Title updater component
function SEOTitle({ title, description }) {
  const location = useLocation()

  useEffect(() => {
    document.title = title

    let metaDesc = document.querySelector('meta[name="description"]')
    if (metaDesc) {
      metaDesc.setAttribute('content', description)
    }

    let canonical = document.querySelector('link[rel="canonical"]')
    if (canonical) {
      canonical.setAttribute('href', `https://illdoit.space${location.pathname}`)
    }

    let ogUrl = document.querySelector('meta[property="og:url"]')
    if (ogUrl) {
      ogUrl.setAttribute('content', `https://illdoit.space${location.pathname}`)
    }

    let ogTitle = document.querySelector('meta[property="og:title"]')
    if (ogTitle) {
      ogTitle.setAttribute('content', title)
    }

    let ogDesc = document.querySelector('meta[property="og:description"]')
    if (ogDesc) {
      ogDesc.setAttribute('content', description)
    }

    let twTitle = document.querySelector('meta[name="twitter:title"]')
    if (twTitle) {
      twTitle.setAttribute('content', title)
    }

    let twDesc = document.querySelector('meta[name="twitter:description"]')
    if (twDesc) {
      twDesc.setAttribute('content', description)
    }

    const section = document.getElementById(location.hash.slice(1))
    if (section) section.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [location, title, description])

  return null
}

function HomePage() {
  return (
    <>
      <SEOTitle 
        title="IllDOIT | Jobs and services in South Africa"
        description="Find local and remote jobs in South Africa. Apply with a bid, post a job as an individual or organisation, or book a service through IllDOIT."
      />
      <Navbar />
      <Hero />
      <About />
      <HowItWorks />
      <Services />
      <WhyChoose />
      <ForProviders />
      <FAQ />
      <Contact />
      <Footer />
    </>
  )
}

function AppDownloadPage() {
  return (
    <>
      <SEOTitle 
        title="Get IllDOIT for Android"
        description="Download the IllDOIT Android preview and learn how to install it, confirm your email and choose a profile."
      />
      <AppDownload />
    </>
  )
}

function FounderPageWrapper() {
  return (
    <>
      <SEOTitle 
        title="Meet the Founders | IllDOIT Leadership Team"
        description="Meet Elvis Raganya (CEO) and Bresley Dimpho Mogofe (CTO), the founders of IllDOIT. Building the future of on-demand services in South Africa."
      />
      <FounderPage />
    </>
  )
}

function BIMILogoPage() {
  return (
    <>
      <SEOTitle 
        title="BIMI Verified Logo | IllDOIT Brand Identity"
        description="IllDOIT BIMI-compliant logo for email authentication. Download the official SVG logo file for Brand Indicators for Message Identification (BIMI)."
      />
      <BIMILogo />
    </>
  )
}

function PrivacyPage() {
  return (
    <>
      <SEOTitle 
        title="Privacy Policy | IllDOIT"
        description="IllDOIT Privacy Policy. We protect your personal information in accordance with South Africa's POPIA. Learn how we collect, use, and safeguard your data."
      />
      <PrivacyPolicy />
    </>
  )
}

function TermsPage() {
  return (
    <>
      <SEOTitle 
        title="Terms of Service | IllDOIT Platform Rules"
        description="IllDOIT Terms of Service. Read our platform rules, user conduct guidelines, payment terms, and liability policies for using our service marketplace."
      />
      <TermsOfService />
    </>
  )
}

function CookiePage() {
  return (
    <>
      <SEOTitle 
        title="Cookie Policy | IllDOIT Tracking & Cookies"
        description="IllDOIT Cookie Policy. Learn how we use cookies and tracking technologies to improve your experience on our platform."
      />
      <CookiePolicy />
    </>
  )
}

function LegalPage() {
  return (
    <>
      <SEOTitle 
        title="Legal Information | IllDOIT Compliance"
        description="IllDOIT legal information. Platform intermediary role, independent providers, policy updates, and compliance with South African regulations."
      />
      <LegalInfo />
    </>
  )
}

function PaymentPage() {
  return (
    <>
      <SEOTitle 
        title="Payment Terms | IllDOIT"
        description="Learn about wallet deposits, job budgets, bookings, withdrawals, refunds and disputes."
      />
      <PaymentTerms />
    </>
  )
}

function NotFoundPage() {
  return (
    <>
      <SEOTitle 
        title="Page Not Found | IllDOIT"
        description="The page you are looking for does not exist. Return to IllDOIT homepage to find jobs and services in South Africa."
      />
      <NotFound />
    </>
  )
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/app" element={<AppDownloadPage />} />
        <Route path="/job/:id" element={<><SEOTitle title="View a job | IllDOIT" description="Open this shared job on IllDOIT to see the details and apply." /><SharedJob /></>} />
        <Route path="/founder" element={<FounderPageWrapper />} />
        <Route path="/logo" element={<BIMILogoPage />} />
        <Route path="/delete-account" element={
          <>
            <SEOTitle title="Delete your account | IllDOIT" description="Request deletion of your IllDOIT account and associated personal data." />
            <DeleteAccount />
          </>
        } />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/tncs" element={<TermsPage />} />
        <Route path="/cooky" element={<CookiePage />} />
        <Route path="/legal" element={<LegalPage />} />
        <Route path="/paymentterms" element={<PaymentPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
