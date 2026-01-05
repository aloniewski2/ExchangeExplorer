# Exchange Testing Platform

A comprehensive cryptocurrency exchange simulation and end-to-end testing framework built with React, TypeScript, and Supabase. This platform provides a visual, real-time demonstration of trading operations with an automated test suite for validating exchange correctness, security, and performance.

![Exchange Dashboard](https://img.shields.io/badge/React-18.3-blue) ![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue) ![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-blue) ![Vite](https://img.shields.io/badge/Vite-5.0-purple)

## 🎯 Overview

This project simulates a real-world cryptocurrency exchange environment with:
- **Live Order Book** with real-time bid/ask visualization
- **Trade Execution Engine** with market and limit orders
- **Position Management** with PnL tracking
- **Automated Testing Framework** with visual simulation

## ✨ Features

### Exchange Simulation
- **Order Book Visualization**: Real-time display of bids and asks with depth indicators
- **Market Data**: Live price feeds with WebSocket support (Gemini API integration)
- **Balance Management**: Track USD and crypto balances with locked/available amounts
- **Position Tracking**: Monitor open positions with live PnL calculations
- **Trade History**: Complete audit trail of all executed trades

### Security Features
- **HMAC Authentication**: Cryptographic request signing for API security
- **Nonce Validation**: Replay attack prevention
- **Rate Limiting**: Configurable request throttling
- **Audit Logging**: Immutable, hash-chained event log

### Testing Framework

#### Test Suites
| Suite | Description |
|-------|-------------|
| **Correctness** | Validates order execution, balance updates, and position management |
| **Idempotency** | Ensures duplicate requests are handled correctly |
| **Rate Limiting** | Tests request throttling and burst handling |
| **Performance** | Measures latency percentiles (P50, P95, P99) and throughput |
| **Failure Injection** | Simulates network failures, price gaps, and order rejections |
| **Edge Cases** | Tests boundary conditions and error handling |
| **State Recovery** | Validates system behavior after failures |

#### Visual Test Simulation
- **Real-time State Visualization**: Watch balances, positions, and order book update live during tests
- **Animated Trade Execution**: See orders flow through the system with visual feedback
- **Event Log**: Color-coded activity log with icons for each event type
- **Step-by-Step Execution**: Slower test execution for observing state changes

### Invariant Checks
Automated verification of system invariants:
- Non-negative balances
- Balance consistency (available + locked = total)
- Valid position quantities
- Order book integrity

## 🚀 Getting Started

### Prerequisites
- Node.js 18+ 
- npm or bun

### Installation

```bash
# Clone the repository
git clone <YOUR_GIT_URL>

# Navigate to project directory
cd <YOUR_PROJECT_NAME>

# Install dependencies
npm install

# Start development server
npm run dev
```

### Environment Variables

The project uses Supabase for backend services. Environment variables are automatically configured:

```env
VITE_SUPABASE_URL=<your-supabase-url>
VITE_SUPABASE_PUBLISHABLE_KEY=<your-anon-key>
```

## 📁 Project Structure

```
src/
├── components/
│   ├── exchange/           # Exchange dashboard components
│   │   ├── ExchangeDashboard.tsx
│   │   ├── OrderBook.tsx
│   │   ├── TradeForm.tsx
│   │   ├── Positions.tsx
│   │   ├── RecentTrades.tsx
│   │   └── ...
│   ├── testing/            # Test framework components
│   │   ├── TestDashboard.tsx
│   │   ├── VisualExchangeSimulation.tsx
│   │   ├── LiveTestSimulation.tsx
│   │   └── ProofArtifacts.tsx
│   └── ui/                 # Reusable UI components (shadcn)
├── hooks/
│   ├── useTestRunner.ts    # Core test execution logic
│   ├── useMarketSimulator.ts
│   ├── useHMACAuth.ts
│   ├── useAuditLog.ts
│   └── ...
├── services/
│   ├── testSuites.ts       # Test suite definitions
│   ├── scenarioRunner.ts   # Test execution engine
│   └── testApiClient.ts    # API client for tests
├── types/
│   ├── exchange.ts         # Exchange domain types
│   └── testing.ts          # Test framework types
└── pages/
    ├── Index.tsx           # Exchange dashboard
    └── NotFound.tsx
```

## 🧪 Running Tests

### Via UI
1. Navigate to `/test` in the application
2. Click "Run All Tests" or run individual suites
3. Watch the visual simulation as tests execute
4. Export results as JSON or Markdown

### Test Modes
- **Mock Mode**: Uses simulated market data (default, faster)
- **Live Mode**: Connects to real Gemini WebSocket feed

## 📊 Test Reports

Test reports include:
- Pass/fail status for each scenario
- Step-by-step execution details
- Performance metrics (latency percentiles, throughput)
- Debug snapshots for failed tests
- Exportable as JSON or Markdown

## 🛠️ Technology Stack

| Category | Technology |
|----------|------------|
| **Frontend** | React 18, TypeScript, Vite |
| **Styling** | Tailwind CSS, shadcn/ui |
| **State Management** | React hooks, Zustand |
| **Backend** | Supabase (Edge Functions, PostgreSQL) |
| **Data Fetching** | TanStack Query |
| **Charts** | Recharts |
| **Animations** | Tailwind CSS animations, Framer Motion patterns |

## 🔧 Configuration

### Test Mode Settings
- **Test Mode Toggle**: Enable/disable test isolation
- **Mock Data Toggle**: Switch between mock and live data
- **Failure Injection**: Enable simulated failures for resilience testing

### Performance Tuning
- `visualDelayMs`: Controls test execution speed (default: 1500ms)
- Rate limit thresholds are configurable per test suite

## 📝 API Endpoints (Edge Functions)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/orders` | POST | Submit new orders |
| `/positions` | GET | Retrieve current positions |
| `/audit` | GET/POST | Access audit log |
| `/test-seed` | POST | Seed test data |
| `/test-reset` | POST | Reset test state |
| `/test-snapshot` | GET | Capture state snapshot |
| `/test-report` | GET | Generate test report |

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- [shadcn/ui](https://ui.shadcn.com/) for the beautiful component library
- [Gemini](https://www.gemini.com/) for WebSocket market data API
- [Supabase](https://supabase.com/) for backend infrastructure
