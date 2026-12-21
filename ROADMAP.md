# Project Roadmap - I'll Do It

See the [MyTryp physical-hire discount plan](design/MYTRYP_HIRE_DISCOUNT.md) for personal promo codes, verified contact matching and MyTryp-controlled rates.

## Current Status: MVP Phase 1

### Completed ✅
- [x] Project structure
- [x] UI/UX design system
- [x] Authentication screens
- [x] Home screen UI
- [x] Explore screen UI
- [x] Services screen UI
- [x] Jobs screen UI
- [x] Profile screen UI
- [x] Wallet screen UI
- [x] Routing setup
- [x] Theme implementation
- [x] Error handling
- [x] Authentication logic
- [x] State management implementation
- [x] Supabase integration (Core)
- [x] Service CRUD
- [x] Job CRUD
- [x] Image upload functionality
- [x] User profile updates logic

### In Progress 🔄
- [🔄] Yoco payment integration (Staged/Testing)
- [ ] Push notifications
- [ ] Maps integration

### Not Started ⏳
- [ ] Analytics
- [ ] Dark mode toggle
- [ ] Localization

---

## Phase 1: Foundation MVP (Current)

**Timeline**: Weeks 1-8

### Sprint 1: Authentication (Week 1-2)
- [ ] Email/password authentication
- [ ] Google OAuth integration
- [ ] Phone verification
- [ ] Password reset
- [ ] Session management
- [ ] Auth guards & redirects

### Sprint 2: User Management (Week 3-4)
- [ ] User profile CRUD
- [ ] Profile picture upload
- [ ] Skill management
- [ ] Location settings
- [ ] Verification system
- [ ] User search

### Sprint 3: Services (Week 5-6)
- [ ] Create service dialog
- [ ] Service listings CRUD
- [ ] Service images
- [ ] Service categories
- [ ] Service search & filtering
- [ ] Service detail view

### Sprint 4: Jobs (Week 7-8)
- [ ] Create job posting
- [ ] Job listings CRUD
- [ ] Job search & filtering
- [ ] Job detail view
- [ ] Application system
- [ ] Job status management

---

## Phase 2: Trust & Security (Weeks 9-12)

### Features
- [ ] ID verification flow
- [ ] Selfie verification (liveness detection)
- [ ] Verified badge system
- [ ] Scam reporting
- [x] User blocking/reporting (Implemented)
- [x] Dispute resolution system (Implemented)
- [x] Transaction escrow (Implemented)
- [ ] Milestone-based payments
- [ ] Fraud detection

---

## Phase 3: Payments & Wallet (Weeks 13-16)

### Features
- [x] Wallet system (Implemented)
- [🔄] Payment processing (Yoco integrated, Ozow/PayFast pending)
- [🔄] Withdrawal system (UI and Repository logic implemented, approval flow pending)
- [x] Transaction history (Implemented)
- [x] Invoice generation (Implemented)
- [x] Dispute handling (Implemented)
- [x] Real-time Messaging (Implemented)
- [x] Image sharing in chat (Implemented)
- [ ] Payment analytics

---

## Phase 4: Local Services (Weeks 17-20)

### Features
- [ ] Location-based services
- [ ] Maps integration
- [ ] Nearby services
- [ ] Distance-based filtering
- [ ] Service scheduling
- [ ] Arrival tracking
- [ ] Safety features
- [ ] Emergency reporting

---

## Phase 5: Mobile App Polish (Weeks 21-24)

### Features
- [ ] Push notifications
- [ ] Offline functionality
- [ ] Data saver mode
- [ ] App shortcuts
- [ ] Widgets
- [ ] Deep linking
- [ ] App performance optimization

---

## Phase 6: Advanced Features (Weeks 25+)

### Learning System
- [ ] Learning hub
- [ ] Tutorials & guides
- [ ] Skill badges
- [ ] Certification system
- [ ] Progress tracking

### Community
- [ ] User feed
- [ ] Portfolio showcase
- [ ] Team hiring
- [ ] Agency system
- [ ] Partnerships

### Analytics & Growth
- [ ] User analytics
- [ ] Performance metrics
- [ ] Recommendation engine
- [ ] Trending services
- [ ] User retention features

---

## Technical Roadmap

### Architecture Improvements
- [ ] Implement clean architecture fully
- [ ] Add repository pattern implementations
- [ ] Complete error handling
- [ ] Add offline caching

### Testing
- [ ] Unit tests (80% coverage)
- [ ] Widget tests
- [ ] Integration tests
- [ ] E2E tests

### DevOps & Deployment
- [ ] CI/CD pipeline
- [ ] Beta testing setup
- [ ] Crash reporting
- [ ] Analytics integration
- [ ] App Store / Play Store setup

---

## Feature Priority Matrix

### High Priority (MVP)
1. ✅ Authentication
2. ✅ User profiles
3. ✅ Service listings
4. ✅ Job postings
5. Wallet
6. Ratings & reviews

### Medium Priority
1. Payment integration
2. Trust verification
3. Local services
4. Push notifications
5. User search improvements

### Low Priority
1. Advanced analytics
2. Learning hub
3. Community features
4. AI recommendations
5. Social integration

---

## Success Metrics

### MVP Success (Weeks 8)
- ✅ 100+ local beta testers
- ✅ 50+ service listings
- ✅ 20+ completed transactions
- ✅ 4.5+ average rating
- ✅ <2s load time
- ✅ 99% uptime

### Phase 2 Success (Weeks 12)
- 500+ active users
- 90% user retention
- 10+ completed jobs daily
- 4.7+ average rating
- Zero security incidents

### Phase 3 Success (Weeks 16)
- 2000+ active users
- 50+ completed jobs daily
- 4.8+ average rating

---

## Resource Allocation

### Team Needed
- 1 Flutter Developer (lead)
- 1 Backend Developer (Supabase)
- 1 UI/UX Designer
- 1 QA/Tester
- 0.5 Product Manager

### Infrastructure
- Supabase (BaaS)
- Firebase (Analytics)
- Sentry (Error tracking)
- Datadog (Performance monitoring)

---

## Risk Mitigation

### Identified Risks
1. Supabase scalability → Use load testing
2. User acquisition → Focus on community
3. Payment fraud → Multiple verification layers
4. Data privacy → GDPR compliance
5. Competition → Focus on local market

### Contingency Plans
- Alternative backends ready
- Community building strategies prepared
- Enhanced security measures
- Regular security audits
- User education programs

---

## Budget Timeline

- **Weeks 1-4**: Foundation (Free tier Supabase)
- **Weeks 5-12**: Growth (Paid Supabase + Firebase)
- **Weeks 13+**: Scaling (Full infrastructure setup)

---

## Quarterly Goals

### Q1 (Weeks 1-12)
- MVP launch
- 500+ active users
- Trust system implementation

### Q2 (Weeks 13-24)
- 5000+ active users
- Payment integration
- Local services expansion
- Community features

### Q3 (Weeks 25-36)
- 20000+ active users
- Advanced features
- Regional expansion
- Business partnerships

### Q4 (Weeks 37+)
- 100000+ active users
- National presence
- Monetization optimization
- Sustainable growth

---

## Long-term Vision (Year 1+)

By end of Year 1:
- National presence across South Africa
- 500K+ monthly active users
- R10M+ transaction volume
- 100+ partnerships
- Profitability path clear
- Regional expansion plans

By end of Year 2:
- Southern Africa expansion
- 5M+ users
- R100M+ transaction volume
- Full feature parity with globals
- Sustainable profitability
- International investors interest

---

## Notes
- Dates are estimates and subject to change based on:
  - Team capacity
  - User feedback
  - Market conditions
  - Technical constraints

- Regular sprint reviews every 2 weeks

- Roadmap adjustments based on real user feedback

- Community feedback shapes priorities

---

**Last Updated**: May 2026
**Next Review**: Bi-weekly sprint reviews
