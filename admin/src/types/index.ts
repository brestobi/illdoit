// ─── Enums ────────────────────────────────────────────────────────────────────
export type VerificationStatus = 'unverified' | 'pending' | 'verified' | 'rejected'
export type UserType = 'job_seeker' | 'employer' | 'organisation' | 'admin' | 'viewer' | 'both'
export type WithdrawalStatus = 'pending' | 'processed' | 'rejected'
export type DisputeStatus = 'open' | 'under_review' | 'resolved' | 'cancelled'
export type OrderStatus = 'pending' | 'in_progress' | 'awaiting_approval' | 'active' | 'completed' | 'cancelled' | 'disputed'
export type JobStatus = 'open' | 'in_progress' | 'completed' | 'cancelled'
export type TransactionType = 'deposit' | 'withdrawal' | 'escrow' | 'escrow_release' | 'payment' | 'job_reservation_refund'
export type TransactionStatus = 'pending' | 'completed' | 'cancelled' | 'failed'

// ─── Core models matching real DB columns ─────────────────────────────────────

/** public.users — all columns from migrations */
export interface User {
  id: string
  email: string | null
  phone: string | null
  display_name: string
  bio: string | null
  avatar_url: string | null
  location: string | null
  skills: string[]
  rating: number
  completed_jobs: number
  is_verified: boolean
  is_onboarding_completed: boolean
  account_status: string
  user_type: UserType
  role: string
  is_admin: boolean
  verification_status: VerificationStatus
  verification_metadata: VerificationMetadata | null
  balance: number
  escrow_balance: number
  push_token: string | null
  is_profile_public: boolean
  show_last_seen: boolean
  show_contact_info: boolean
  created_at: string
  updated_at: string
}

export interface VerificationMetadata {
  id_type?: string
  id_front_url?: string
  id_back_url?: string | null
  selfie_url?: string
  submitted_at?: string
  rejection_reason?: string
}

/** public.withdrawal_requests */
export interface WithdrawalRequest {
  id: string
  user_id: string
  amount: number
  bank_name: string
  account_holder: string
  account_number: string
  branch_code: string
  account_type: string
  status: WithdrawalStatus
  rejection_reason: string | null
  created_at: string
  updated_at: string
  // joined
  user?: Pick<User, 'id' | 'email' | 'phone' | 'display_name' | 'avatar_url' | 'balance'>
}

/** public.disputes */
export interface Dispute {
  id: string
  order_id: string
  raised_by: string
  reason: string
  description: string
  status: DisputeStatus
  resolution_summary: string | null
  resolved_at: string | null
  created_at: string
  updated_at: string
  // joined
  order?: Order
  raiser?: Pick<User, 'id' | 'email' | 'display_name' | 'avatar_url'>
}

/** public.orders */
export interface Order {
  id: string
  buyer_id: string
  seller_id: string
  service_id: string | null
  job_id: string | null
  amount: number
  fee: number
  status: OrderStatus
  created_at: string
  updated_at: string
  buyer?: Pick<User, 'id' | 'email' | 'display_name' | 'avatar_url'>
  seller?: Pick<User, 'id' | 'email' | 'display_name' | 'avatar_url'>
}

/** public.jobs */
export interface Job {
  id: string
  client_id: string
  title: string
  description: string
  category: string
  budget: number
  deadline: string
  status: JobStatus
  location: string | null
  images: string[]
  created_at: string
  updated_at: string
  client?: Pick<User, 'id' | 'email' | 'display_name'>
  application_count?: number
  shortlist_count?: number
}

/** public.services */
export interface Service {
  id: string
  user_id: string
  title: string
  description: string
  category: string
  price: number
  delivery_time: number
  images: string[]
  rating: number
  total_orders: number
  is_active: boolean
  created_at: string
  updated_at: string
  user?: Pick<User, 'id' | 'email' | 'display_name'>
}

/** public.transactions */
export interface Transaction {
  id: string
  sender_id: string
  receiver_id: string
  order_id: string | null
  amount: number
  fee: number
  type: TransactionType
  status: TransactionStatus
  reference: string | null
  created_at: string
  updated_at: string
}

/** public.payments */
export interface Payment {
  id: string
  user_id: string
  amount: number
  currency: string
  status: 'pending' | 'successful' | 'failed'
  reference: string
  external_id: string | null
  metadata: Record<string, unknown> | null
  created_at: string
  updated_at: string
}

/** public.messages */
export interface Message {
  id: string
  sender_id: string
  receiver_id: string
  content: string
  image_url: string | null
  is_read: boolean
  created_at: string
}

/** public.reviews */
export interface Review {
  id: string
  reviewer_id: string
  target_user_id: string
  service_id: string | null
  rating: number
  comment: string | null
  created_at: string
}

/** public.job_applications */
export interface JobApplication {
  id: string
  job_id: string
  applicant_id: string
  cover_letter: string | null
  bid_amount: number | null
  status: 'pending' | 'accepted' | 'rejected' | 'withdrawn'
  cv_id?: string | null
  application_shortlists?: { application_id: string } | null
  created_at: string
  updated_at: string
  applicant?: Pick<User, 'id' | 'email' | 'display_name' | 'avatar_url' | 'rating'>
  job?: Pick<Job, 'id' | 'title' | 'budget'>
}

// ─── Dashboard stats ──────────────────────────────────────────────────────────
export interface DashboardStats {
  totalUsers: number
  verifiedUsers: number
  pendingVerifications: number
  activeJobs: number
  pendingWithdrawals: number
  pendingWithdrawalsValue: number
  totalEscrow: number
  totalBalance: number
  activeDisputes: number
  totalOrders: number
  completedOrders: number
  totalRevenue: number          // sum of fees
  newUsersThisWeek: number
  chartData: { month: string; revenue: number; escrow: number }[]
}
