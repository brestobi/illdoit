import React, { useState, useRef } from 'react'
import { motion, useInView, AnimatePresence } from 'framer-motion'
import { ChevronDown, ChevronUp } from 'lucide-react'

const FadeIn = ({ children, delay = 0, className = "" }) => {
  const ref = useRef(null)
  const isInView = useInView(ref, { once: true, margin: "-50px" })

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 40 }}
      animate={isInView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.7, delay, ease: "easeOut" }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

const FAQ = () => {
  const [openIndex, setOpenIndex] = useState(null)

  const faqs = [
    {
      question: "Which profile should I choose?",
      answer: "Use a job seeker profile to apply for jobs or offer services. Choose individual employer to hire for yourself, or organisation to post on behalf of a business or group."
    },
    {
      question: "What happens to my job budget?",
      answer: "Add money to your wallet through Yoco. IllDOIT reserves the full budget before your job appears. If the job expires or you cancel it before hiring anyone, the reserved amount returns to your wallet."
    },
    {
      question: "When do I need to verify my identity?",
      answer: "You need an identity check to post a job, apply for in-person work, publish a service or book one. For an organisation, the check covers the person managing its profile."
    },
    {
      question: "How is a service different from a job?",
      answer: "For a job, the employer sets a budget and compares bids. For a service, the provider sets a price and delivery time. You can review these details before reserving the amount and following progress in your orders."
    },
    {
      question: "How do I get the app?",
      answer: "The Android preview is available from the Get App page. Download the APK, install it and confirm your email with the six-digit code when you register."
    },
    {
      question: "How do I withdraw money?",
      answer: "Open your wallet to check your available balance. Verify your identity, enter the amount and bank details, then review your withdrawal request. Track its status in the wallet."
    },
    {
      question: "Can I work remotely?",
      answer: "Yes. Look for jobs labelled Remote. In-person jobs and local services depend on what people post in your area."
    }
  ]

  return (
    <section id="faq" className="py-16 sm:py-24 bg-slate-50">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <FadeIn className="text-center mb-12 sm:mb-16">
          <span className="inline-block px-4 py-1.5 rounded-full bg-blue-50 text-blue-600 text-sm font-semibold mb-4">
            Got Questions?
          </span>
          <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-slate-900 mb-4">
            Frequently Asked Questions
          </h2>
          <p className="text-base sm:text-lg text-slate-600 px-2">
            Everything you need to know about IllDOIT.
          </p>
        </FadeIn>

        <div className="space-y-3 sm:space-y-4">
          {faqs.map((faq, index) => (
            <FadeIn key={index} delay={index * 0.05}>
              <motion.div className="bg-white rounded-xl sm:rounded-2xl border border-slate-100 overflow-hidden hover:shadow-md transition-shadow">
                <button
                  onClick={() => setOpenIndex(openIndex === index ? null : index)}
                  className="w-full flex items-center justify-between p-4 sm:p-6 text-left"
                >
                  <span className="font-semibold text-slate-900 pr-4 text-sm sm:text-base">{faq.question}</span>
                  <motion.div
                    animate={{ rotate: openIndex === index ? 180 : 0 }}
                    transition={{ duration: 0.2 }}
                    className="flex-shrink-0"
                  >
                    {openIndex === index ? (
                      <ChevronUp size={18} className="text-blue-600 sm:size-5" />
                    ) : (
                      <ChevronDown size={18} className="text-slate-400 sm:size-5" />
                    )}
                  </motion.div>
                </button>
                <AnimatePresence>
                  {openIndex === index && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3 }}
                    >
                      <div className="px-4 sm:px-6 pb-4 sm:pb-6 text-sm sm:text-base text-slate-600 leading-relaxed">
                        {faq.answer}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            </FadeIn>
          ))}
        </div>
      </div>
    </section>
  )
}

export default FAQ
