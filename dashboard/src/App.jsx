
import { useEffect, useState } from 'react'
import {
  Activity,
  BrainCircuit,
  Gauge,
  Factory,
  AlertTriangle,
  CheckCircle2,
  LoaderCircle,
  RefreshCw,
  Thermometer,
  Zap,
  Settings2,
  BarChart3,
  Clock,
  Eye,
  X,
  CalendarDays,
  Hash,
  Cpu,
  Lightbulb,
  ShieldAlert,
  Wrench,
  ClipboardCheck,
  TrendingUp,
  Package,
  IndianRupee,
  Filter,
  Trash2
} from 'lucide-react'

import {
  BarChart,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Bar,
  Cell,
  PieChart,
  Pie,
  Legend
} from 'recharts'

import './App.css'

const initialForm = {
  type: 'M',
  air_temperature_k: 300,
  process_temperature_k: 310,
  rotational_speed_rpm: 1500,
  torque_nm: 40,
  tool_wear_min: 120
}

const initialFilters = {
  job_status: '',
  machine: '',
  operation_type: ''
}

const featureLabels = {
  tool_wear_min: 'Tool Wear',
  torque_nm: 'Torque',
  rotational_speed_rpm: 'Rotational Speed',
  air_temperature_k: 'Air Temperature',
  process_temperature_k: 'Process Temperature',
  type_L: 'Product Type L',
  type_M: 'Product Type M'
}

const chartColors = [
  '#ff8738',
  '#55a6db',
  '#a78bfa',
  '#55d69e',
  '#e8b65c'
]

function formatDate(date) {
  if (!date) return 'Date unavailable'

  return new Date(date).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

function formatINR(value) {
  return `₹${Number(value || 0).toLocaleString('en-IN', {
    maximumFractionDigits: 2
  })}`
}

function getPriorityClass(priority) {
  const value = priority?.toLowerCase()

  if (value === 'high') return 'high'
  if (value === 'medium') return 'medium'

  return 'low'
}

function App() {
  const [form, setForm] = useState(initialForm)
  const [result, setResult] = useState(null)
  const [history, setHistory] = useState([])
  const [selectedHistoryItem, setSelectedHistoryItem] = useState(null)

  const [assessments, setAssessments] = useState([])
  const [recommendationLoading, setRecommendationLoading] = useState(true)
  const [recommendationError, setRecommendationError] = useState('')

  const [businessData, setBusinessData] = useState(null)
  const [businessLoading, setBusinessLoading] = useState(true)
  const [businessError, setBusinessError] = useState('')

  // NAVIGATION
  const [activeNav, setActiveNav] = useState('dashboard')

  const navigateToSection = (section) => {
    setActiveNav(section)

    const sectionIds = {
      dashboard: 'dashboard',
      manufacturing: 'manufacturing',
      predictions: 'predictions'
    }

    document.getElementById(sectionIds[section])?.scrollIntoView({
      behavior: 'smooth',
      block: 'start'
    })
  }

  // BUSINESS FILTERS
  const [filterOptions, setFilterOptions] = useState({
    job_status: [],
    machines: [],
    operation_types: []
  })

  const [filters, setFilters] = useState(initialFilters)
  const [filterOptionsLoading, setFilterOptionsLoading] = useState(true)

  const [loading, setLoading] = useState(false)
  const [historyLoading, setHistoryLoading] = useState(true)
  const [error, setError] = useState('')
  const [historyError, setHistoryError] = useState('')
  const [deletingPredictionId, setDeletingPredictionId] = useState(null)

  // LOAD PREDICTION HISTORY
  const loadHistory = async () => {
    try {
      setHistoryError('')

      const response = await fetch('/history')

      if (!response.ok) {
        throw new Error('Unable to load prediction history.')
      }

      const data = await response.json()
      setHistory(data.history || [])
    } catch (err) {
      setHistoryError(err.message)
    } finally {
      setHistoryLoading(false)
    }
  }

  // LOAD MAINTENANCE RECOMMENDATIONS
  const loadRecommendations = async () => {
    try {
      setRecommendationError('')

      const response = await fetch('/recommendations')

      if (!response.ok) {
        throw new Error('Unable to load maintenance recommendations.')
      }

      const data = await response.json()
      setAssessments(data.assessments || [])
    } catch (err) {
      setRecommendationError(err.message)
    } finally {
      setRecommendationLoading(false)
    }
  }

  // LOAD BUSINESS FILTER OPTIONS
  const loadBusinessFilterOptions = async () => {
    try {
      setFilterOptionsLoading(true)

      const response = await fetch('/business-filter-options')

      if (!response.ok) {
        const data = await response.json()
        throw new Error(
          data.detail || 'Unable to load business filter options.'
        )
      }

      const data = await response.json()

      setFilterOptions({
        job_status: data.job_status || [],
        machines: data.machines || [],
        operation_types: data.operation_types || []
      })
    } catch (err) {
      setBusinessError(err.message)
    } finally {
      setFilterOptionsLoading(false)
    }
  }

  // LOAD FILTERED BUSINESS INTELLIGENCE DATA
  const loadBusinessInsights = async (selectedFilters = initialFilters) => {
    try {
      setBusinessLoading(true)
      setBusinessError('')

      const queryParams = new URLSearchParams()

      if (selectedFilters.job_status) {
        queryParams.set('job_status', selectedFilters.job_status)
      }

      if (selectedFilters.machine) {
        queryParams.set('machine', selectedFilters.machine)
      }

      if (selectedFilters.operation_type) {
        queryParams.set('operation_type', selectedFilters.operation_type)
      }

      const queryString = queryParams.toString()

      const url = queryString
        ? `/business-insights?${queryString}`
        : '/business-insights'

      const response = await fetch(url)

      if (!response.ok) {
        const data = await response.json()
        throw new Error(
          data.detail || 'Unable to load business insights.'
        )
      }

      const data = await response.json()
      setBusinessData(data)
    } catch (err) {
      setBusinessError(err.message)
    } finally {
      setBusinessLoading(false)
    }
  }

  // LOAD INITIAL DATA
  useEffect(() => {
    loadHistory()
    loadRecommendations()
    loadBusinessFilterOptions()
    loadBusinessInsights(initialFilters)
  }, [])

  // RELOAD BUSINESS DATA WHEN FILTERS CHANGE
  useEffect(() => {
    if (
      !filterOptionsLoading &&
      (
        filters.job_status !== '' ||
        filters.machine !== '' ||
        filters.operation_type !== ''
      )
    ) {
      loadBusinessInsights(filters)
    }
  }, [filters])

  // HANDLE BUSINESS FILTER CHANGES
  const handleFilterChange = (event) => {
    const { name, value } = event.target

    setFilters((previous) => ({
      ...previous,
      [name]: value
    }))
  }

  // RESET BUSINESS FILTERS
  const resetBusinessFilters = () => {
    setFilters(initialFilters)
    loadBusinessInsights(initialFilters)
  }

  // HANDLE INPUT CHANGES
  const handleChange = (event) => {
    const { name, value } = event.target

    setForm((previous) => ({
      ...previous,
      [name]: name === 'type' ? value : Number(value)
    }))
  }

  // GENERATE MACHINE FAILURE PREDICTION
  const handleSubmit = async (event) => {
    event.preventDefault()

    setLoading(true)
    setError('')
    setHistoryError('')

    try {
      const response = await fetch('/predict', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify(form)
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Prediction request failed.')
      }

      setResult(data)

      await Promise.all([
        loadHistory(),
        loadRecommendations()
      ])
    } catch (err) {
      setError(
        err.message || 'Unable to connect to the prediction service.'
      )
    } finally {
      setLoading(false)
    }
  }

  // DELETE INDIVIDUAL PREDICTION
  const deletePrediction = async (predictionId) => {
    const confirmed = window.confirm(
      `Are you sure you want to delete prediction #${predictionId}?`
    )

    if (!confirmed) return

    try {
      setDeletingPredictionId(predictionId)
      setHistoryError('')

      const response = await fetch(`/history/${predictionId}`, {
        method: 'DELETE'
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.detail || 'Unable to delete this prediction.'
        )
      }

      // Immediately remove the deleted prediction from the UI.
      setHistory((previous) =>
        previous.filter((item) => item.id !== predictionId)
      )

      // Remove its corresponding maintenance assessment.
      setAssessments((previous) =>
        previous.filter((item) => item.id !== predictionId)
      )

      // Close the details modal if it belongs to the deleted record.
      if (selectedHistoryItem?.id === predictionId) {
        setSelectedHistoryItem(null)
      }

      // Clear the current result if it belongs to the deleted record.
      if (result?.id === predictionId) {
        setResult(null)
      }

      // Refresh history and maintenance recommendations.
      await Promise.all([
        loadHistory(),
        loadRecommendations()
      ])

    } catch (err) {
      setHistoryError(err.message)
    } finally {
      setDeletingPredictionId(null)
    }
  }

  // CLEAR ALL SAVED PREDICTION HISTORY
  const clearHistory = async () => {
    const confirmed = window.confirm(
      'Are you sure you want to permanently delete all prediction history?'
    )

    if (!confirmed) return

    try {
      setHistoryError('')

      const response = await fetch('/history', {
        method: 'DELETE'
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.detail || 'Unable to clear prediction history.'
        )
      }

      setHistory([])
      setAssessments([])
      setSelectedHistoryItem(null)
      setResult(null)
    } catch (err) {
      setHistoryError(err.message)
    }
  }

  // SHAP CHART DATA
  const chartData = result?.explanation?.map((item) => ({
    feature: featureLabels[item.feature] || item.feature,
    value: item.shap_value,
    impact: item.impact
  })) || []

  // TOTAL MAINTENANCE RECOMMENDATIONS
  const totalRecommendations = assessments.reduce(
    (total, assessment) =>
      total + (assessment.recommendation_count || 0),
    0
  )

  // BUSINESS CHART DATA
  const costChartData = businessData?.cost_breakdown?.map(
    (item) => ({
      category: item.category,
      amount: item.amount_inr
    })
  ) || []

  const productionChartData = businessData
    ? [
        {
          category: 'Production',
          Planned: businessData.production_performance.planned_units,
          Produced: businessData.production_performance.produced_units
        }
      ]
    : []

  const jobStatusData = businessData?.job_status?.map(
    (item) => ({
      name: item.status,
      value: item.count
    })
  ) || []

  // MACHINE PRODUCTION PERFORMANCE DATA
  const machinePerformanceChartData =
    businessData?.machine_performance?.map((item) => ({
      machine: item.machine,
      Planned: Number(item.planned_units || 0),
      Produced: Number(item.produced_units || 0),
      achievement: Number(item.production_achievement || 0),
      availability: Number(item.machine_availability || 0)
    })) || []

  // BEST-PERFORMING MACHINE
  const bestPerformingMachine = machinePerformanceChartData.length > 0
    ? machinePerformanceChartData.reduce((best, current) =>
        current.achievement > best.achievement ? current : best
      )
    : null

  // LOWEST-PERFORMING MACHINE
  const lowestPerformingMachine = machinePerformanceChartData.length > 0
    ? machinePerformanceChartData.reduce((lowest, current) =>
        current.achievement < lowest.achievement ? current : lowest
      )
    : null

  // AVERAGE MACHINE PRODUCTION ACHIEVEMENT
  const averageMachineAchievement =
    machinePerformanceChartData.length > 0
      ? machinePerformanceChartData.reduce(
          (total, machine) => total + machine.achievement,
          0
        ) / machinePerformanceChartData.length
      : 0

  // RESET INPUT FORM
  const resetForm = () => {
    setForm(initialForm)
    setResult(null)
    setError('')
  }

  return (
    <div className="app-shell">

      {/* TOP NAVIGATION */}
      <aside className="sidebar">

        <div className="brand">
          <div className="brand-icon">
            <BrainCircuit size={25} />
          </div>
          <div>
            <h2>OpsIntel</h2>
            <span>BUSINESS INTELLIGENCE</span>
          </div>
        </div>

        <nav className="navbar-links">

          <button
            type="button"
            className={`nav-item ${activeNav === 'dashboard' ? 'active' : ''}`}
            onClick={() => navigateToSection('dashboard')}
          >
            <Activity size={19} />
            <span>Dashboard</span>
          </button>

          <button
            type="button"
            className={`nav-item ${activeNav === 'manufacturing' ? 'active' : ''}`}
            onClick={() => navigateToSection('manufacturing')}
          >
            <Factory size={19} />
            <span>Manufacturing</span>
          </button>

          <button
            type="button"
            className={`nav-item ${activeNav === 'predictions' ? 'active' : ''}`}
            onClick={() => navigateToSection('predictions')}
          >
            <BarChart3 size={19} />
            <span>AI Predictions</span>
          </button>

        </nav>

        <div className="sidebar-bottom">
          <div className="system-status">
            <span className="status-dot"></span>
            <div>
              <strong>AI Engine</strong>
              <small>Connected to backend</small>
            </div>
          </div>
        </div>

      </aside>

      {/* MAIN CONTENT */}
      <main className="main-content">

        {/* BUSINESS INTELLIGENCE DASHBOARD */}
        <section className="business-section" id="dashboard">

          <div className="business-section-heading">
            <div>
              <span className="eyebrow">BUSINESS PERFORMANCE</span>
              <h2>Business Intelligence</h2>
              <p>
                Manufacturing performance, production costs and
                operational insights from your integrated dataset.
              </p>
            </div>

            <div className="business-heading-icon">
              <TrendingUp size={25} />
            </div>
          </div>

          {businessError && (
            <div className="error-message">
              <AlertTriangle size={17} />
              {businessError}
            </div>
          )}

          {businessLoading && !businessData ? (
            <div className="business-loading">
              <LoaderCircle className="spin" size={28} />
              <p>Loading business intelligence...</p>
            </div>
          ) : businessData ? (
            <>

              {/* BUSINESS OVERVIEW: FILTERS LEFT, KPIs RIGHT */}
              <div className="business-overview-layout">

                {/* LEFT: BUSINESS FILTERS */}
                <div className="business-filter-panel">

                  <div className="business-filter-heading">
                    <div>
                      <Filter size={18} />
                      <strong>Business Filters</strong>
                    </div>

                    <button
                      type="button"
                      className="business-filter-reset"
                      onClick={resetBusinessFilters}
                      disabled={
                        !filters.job_status &&
                        !filters.machine &&
                        !filters.operation_type
                      }
                    >
                      Reset
                    </button>
                  </div>

                  <div className="business-filter-grid">

                    <div className="business-filter-control">
                      <label htmlFor="business-job-status">Job Status</label>
                      <select
                        id="business-job-status"
                        name="job_status"
                        value={filters.job_status}
                        onChange={handleFilterChange}
                        disabled={filterOptionsLoading}
                      >
                        <option value="">All Job Statuses</option>
                        {filterOptions.job_status.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="business-filter-control">
                      <label htmlFor="business-machine">Machine</label>
                      <select
                        id="business-machine"
                        name="machine"
                        value={filters.machine}
                        onChange={handleFilterChange}
                        disabled={filterOptionsLoading}
                      >
                        <option value="">All Machines</option>
                        {filterOptions.machines.map((machine) => (
                          <option key={machine} value={machine}>
                            {machine}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="business-filter-control">
                      <label htmlFor="business-operation">Operation Type</label>
                      <select
                        id="business-operation"
                        name="operation_type"
                        value={filters.operation_type}
                        onChange={handleFilterChange}
                        disabled={filterOptionsLoading}
                      >
                        <option value="">All Operation Types</option>
                        {filterOptions.operation_types.map((operation) => (
                          <option key={operation} value={operation}>
                            {operation}
                          </option>
                        ))}
                      </select>
                    </div>

                  </div>

                  <div className="business-filter-status">
                    {filterOptionsLoading ? (
                      <span>Loading filter options...</span>
                    ) : (
                      <span>
                        Showing {businessData?.filtered_records ?? 0} of{' '}
                        {businessData?.dataset_records ?? 0} records
                      </span>
                    )}

                    {businessLoading && (
                      <span className="business-filter-loading">
                        <LoaderCircle className="spin" size={14} />
                        Updating...
                      </span>
                    )}
                  </div>

                </div>

                {/* RIGHT: ALL BUSINESS KPIs */}
                <div className="business-kpi-area">

                  <div className="business-kpi-grid">

                    <div className="business-kpi-card">
                      <div className="business-kpi-top">
                        <span>TOTAL PRODUCTION COST</span>
                        <IndianRupee size={19} />
                      </div>
                      <strong>
                        {formatINR(businessData.kpis.total_production_cost_inr)}
                      </strong>
                      <small>Overall manufacturing cost</small>
                    </div>

                    <div className="business-kpi-card">
                      <div className="business-kpi-top">
                        <span>PRODUCTION ACHIEVEMENT</span>
                        <TrendingUp size={19} />
                      </div>
                      <strong>{businessData.kpis.production_achievement}%</strong>
                      <small>Actual vs planned production</small>
                    </div>

                    <div className="business-kpi-card">
                      <div className="business-kpi-top">
                        <span>JOB COMPLETION RATE</span>
                        <ClipboardCheck size={19} />
                      </div>
                      <strong>{businessData.kpis.completion_rate}%</strong>
                      <small>
                        {businessData.kpis.completed_jobs} of{' '}
                        {businessData.kpis.total_jobs} jobs completed
                      </small>
                    </div>

                    <div className="business-kpi-card">
                      <div className="business-kpi-top">
                        <span>MACHINE AVAILABILITY</span>
                        <Gauge size={19} />
                      </div>
                      <strong>{businessData.kpis.machine_availability}%</strong>
                      <small>Average recorded availability</small>
                    </div>

                    <div className="business-kpi-card">
                      <div className="business-kpi-top">
                        <span>ENERGY CONSUMPTION</span>
                        <Zap size={19} />
                      </div>
                      <strong>
                        {Number(
                          businessData.kpis.total_energy_consumption_kwh
                        ).toLocaleString('en-IN')}
                      </strong>
                      <small>kWh total consumption</small>
                    </div>

                    <div className="business-kpi-card">
                      <div className="business-kpi-top">
                        <span>AVERAGE COST PER UNIT</span>
                        <Package size={19} />
                      </div>
                      <strong>
                        {formatINR(businessData.kpis.average_cost_per_unit_inr)}
                      </strong>
                      <small>Average recorded unit cost</small>
                    </div>

                  </div>

                </div>

              </div>

              {/* MANUFACTURING CHARTS */}
              <div className="business-chart-grid">

                {/* PRODUCTION PERFORMANCE */}
                <div className="panel business-chart-panel">
                  <div className="panel-heading">
                    <div>
                      <span className="eyebrow">OUTPUT ANALYSIS</span>
                      <h3>Production Performance</h3>
                      <p>Planned production compared with actual output.</p>
                    </div>
                    <Factory size={21} />
                  </div>

                  <div className="business-chart">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={productionChartData}
                        margin={{
                          top: 15,
                          right: 15,
                          left: 0,
                          bottom: 5
                        }}
                      >
                        <CartesianGrid
                          stroke="#30333c"
                          strokeDasharray="3 3"
                          vertical={false}
                        />
                        <XAxis
                          dataKey="category"
                          stroke="#858995"
                          tick={{ fontSize: 11 }}
                        />
                        <YAxis
                          stroke="#858995"
                          tick={{ fontSize: 11 }}
                        />
                        <Tooltip
                          contentStyle={{
                            background: '#1b1e26',
                            border: '1px solid #393d48',
                            borderRadius: '9px',
                            color: '#ffffff'
                          }}
                        />
                        <Legend />
                        <Bar
                          dataKey="Planned"
                          fill="#55a6db"
                          radius={[5, 5, 0, 0]}
                          barSize={55}
                        />
                        <Bar
                          dataKey="Produced"
                          fill="#ff8738"
                          radius={[5, 5, 0, 0]}
                          barSize={55}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="business-chart-footer">
                    <span>Production shortfall</span>
                    <strong>
                      {Number(
                        businessData.production_performance.shortfall_units
                      ).toLocaleString('en-IN')} units
                    </strong>
                  </div>
                </div>

                {/* MACHINE PRODUCTION EFFICIENCY */}
                <div className="panel business-chart-panel">
                  <div className="panel-heading">
                    <div>
                      <span className="eyebrow">MACHINE ANALYTICS</span>
                      <h3>Machine Production Efficiency</h3>
                      <p>Planned vs actual production across machines.</p>
                    </div>
                    <Factory size={21} />
                  </div>

                  {machinePerformanceChartData.length > 0 ? (
                    <div className="business-chart">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={machinePerformanceChartData}
                          layout="vertical"
                          margin={{
                            top: 10,
                            right: 20,
                            left: 5,
                            bottom: 5
                          }}
                        >
                          <CartesianGrid
                            stroke="#30333c"
                            strokeDasharray="3 3"
                            horizontal={false}
                          />
                          <XAxis
                            type="number"
                            stroke="#858995"
                            tick={{ fontSize: 10 }}
                          />
                          <YAxis
                            type="category"
                            dataKey="machine"
                            width={50}
                            stroke="#858995"
                            tick={{ fontSize: 11 }}
                          />
                          <Tooltip
                            formatter={(value, name) => [
                              `${Number(value).toLocaleString('en-IN')} units`,
                              name
                            ]}
                            contentStyle={{
                              background: '#1b1e26',
                              border: '1px solid #393d48',
                              borderRadius: '9px',
                              color: '#ffffff'
                            }}
                          />
                          <Legend />
                          <Bar
                            dataKey="Planned"
                            fill="#55a6db"
                            radius={[0, 5, 5, 0]}
                            barSize={12}
                          />
                          <Bar
                            dataKey="Produced"
                            fill="#ff8738"
                            radius={[0, 5, 5, 0]}
                            barSize={12}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="chart-empty">
                      <Factory size={28} />
                      <p>No machine performance data available.</p>
                    </div>
                  )}

                  <div className="business-chart-footer">
                    <span>Lowest production achievement</span>
                    <strong>
                      {lowestPerformingMachine
                        ? `${lowestPerformingMachine.machine} · ${lowestPerformingMachine.achievement}%`
                        : 'No machine data'}
                    </strong>
                  </div>
                </div>

                {/* COST BREAKDOWN */}
                <div className="panel business-chart-panel">
                  <div className="panel-heading">
                    <div>
                      <span className="eyebrow">FINANCIAL ANALYSIS</span>
                      <h3>Production Cost Breakdown</h3>
                      <p>Cost contribution by operational category.</p>
                    </div>
                    <IndianRupee size={21} />
                  </div>

                  <div className="business-chart cost-chart">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={costChartData}
                        layout="vertical"
                        margin={{
                          top: 5,
                          right: 25,
                          left: 10,
                          bottom: 5
                        }}
                      >
                        <CartesianGrid
                          stroke="#30333c"
                          horizontal={false}
                        />
                        <XAxis
                          type="number"
                          stroke="#858995"
                          tick={{ fontSize: 10 }}
                        />
                        <YAxis
                          type="category"
                          dataKey="category"
                          width={105}
                          stroke="#858995"
                          tick={{ fontSize: 10 }}
                        />
                        <Tooltip
                          formatter={(value) => [
                            formatINR(value),
                            'Cost'
                          ]}
                          contentStyle={{
                            background: '#1b1e26',
                            border: '1px solid #393d48',
                            borderRadius: '9px',
                            color: '#ffffff'
                          }}
                        />
                        <Bar
                          dataKey="amount"
                          radius={[0, 5, 5, 0]}
                          barSize={20}
                        >
                          {costChartData.map((item, index) => (
                            <Cell
                              key={item.category}
                              fill={chartColors[index % chartColors.length]}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="business-chart-footer">
                    <span>Total production cost</span>
                    <strong>
                      {formatINR(
                        businessData.kpis.total_production_cost_inr
                      )}
                    </strong>
                  </div>
                </div>

                {/* JOB STATUS */}
                <div className="panel business-chart-panel">
                  <div className="panel-heading">
                    <div>
                      <span className="eyebrow">OPERATIONS ANALYSIS</span>
                      <h3>Job Status Distribution</h3>
                      <p>Distribution of recorded manufacturing jobs.</p>
                    </div>
                    <ClipboardCheck size={21} />
                  </div>

                  <div className="business-chart status-chart">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={jobStatusData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="48%"
                          innerRadius={58}
                          outerRadius={95}
                          paddingAngle={3}
                          stroke="none"
                        >
                          {jobStatusData.map((item, index) => (
                            <Cell
                              key={item.name}
                              fill={chartColors[index % chartColors.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            background: '#1b1e26',
                            border: '1px solid #393d48',
                            borderRadius: '9px',
                            color: '#ffffff'
                          }}
                        />
                        <Legend
                          verticalAlign="bottom"
                          height={30}
                          formatter={(value) => (
                            <span style={{
                              color: '#b8bac4',
                              fontSize: '11px'
                            }}>
                              {value}
                            </span>
                          )}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="business-chart-footer">
                    <span>Total recorded jobs</span>
                    <strong>
                      {businessData.kpis.total_jobs.toLocaleString('en-IN')}
                    </strong>
                  </div>
                </div>

                {/* COST SUMMARY */}
                <div className="panel business-chart-panel">
                  <div className="panel-heading">
                    <div>
                      <span className="eyebrow">COST MANAGEMENT</span>
                      <h3>Expense Summary</h3>
                      <p>Major manufacturing expense categories.</p>
                    </div>
                    <IndianRupee size={21} />
                  </div>

                  <div className="business-expense-list">
                    {businessData.cost_breakdown.map((item, index) => (
                      <div
                        className="business-expense-item"
                        key={item.category}
                      >
                        <div className="business-expense-name">
                          <span
                            className="business-expense-dot"
                            style={{
                              background: chartColors[
                                index % chartColors.length
                              ]
                            }}
                          />
                          <span>{item.category}</span>
                        </div>
                        <strong>{formatINR(item.amount_inr)}</strong>
                      </div>
                    ))}
                  </div>

                  <div className="business-chart-footer">
                    <span>Scrap & rework cost</span>
                    <strong>
                      {formatINR(
                        businessData.kpis.scrap_rework_cost_inr
                      )}
                    </strong>
                  </div>
                </div>

              </div>

              {/* MACHINE PERFORMANCE SUMMARY */}
              <div className="machine-summary-panel" id="manufacturing">

                <div className="panel-heading">
                  <div>
                    <span className="eyebrow">MACHINE COMPARISON</span>
                    <h3>Machine Performance Summary</h3>
                    <p>
                      Key production performance indicators for the
                      currently selected machines.
                    </p>
                  </div>
                  <Gauge size={23} />
                </div>

                {machinePerformanceChartData.length > 0 ? (
                  <div className="machine-summary-grid">

                    <div className="machine-summary-card">
                      <div className="machine-summary-icon best">
                        <TrendingUp size={21} />
                      </div>
                      <span>BEST-PERFORMING MACHINE</span>
                      <strong>
                        {bestPerformingMachine.machine}
                      </strong>
                      <div className="machine-summary-value">
                        {bestPerformingMachine.achievement.toFixed(2)}%
                      </div>
                      <small>
                        Highest production achievement
                      </small>
                    </div>

                    <div className="machine-summary-card">
                      <div className="machine-summary-icon lowest">
                        <AlertTriangle size={21} />
                      </div>
                      <span>LOWEST-PERFORMING MACHINE</span>
                      <strong>
                        {lowestPerformingMachine.machine}
                      </strong>
                      <div className="machine-summary-value">
                        {lowestPerformingMachine.achievement.toFixed(2)}%
                      </div>
                      <small>
                        Lowest production achievement
                      </small>
                    </div>

                    <div className="machine-summary-card">
                      <div className="machine-summary-icon average">
                        <Gauge size={21} />
                      </div>
                      <span>AVERAGE PRODUCTION ACHIEVEMENT</span>
                      <strong>
                        {averageMachineAchievement.toFixed(2)}%
                      </strong>
                      <div className="machine-summary-progress">
                        <div
                          style={{
                            width: `${Math.min(
                              Math.max(averageMachineAchievement, 0),
                              100
                            )}%`
                          }}
                        />
                      </div>
                      <small>
                        Across {machinePerformanceChartData.length} machine
                        {machinePerformanceChartData.length === 1 ? '' : 's'}
                      </small>
                    </div>

                  </div>
                ) : (
                  <div className="chart-empty">
                    <Factory size={28} />
                    <p>No machine performance data available.</p>
                  </div>
                )}

              </div>

              {/* BUSINESS INSIGHTS */}
              <div className="business-insights-panel">

                <div className="panel-heading">
                  <div>
                    <span className="eyebrow">ACTIONABLE INTELLIGENCE</span>
                    <h3>Business Insights & Recommendations</h3>
                    <p>
                      Operational observations generated from the
                      current business KPIs.
                    </p>
                  </div>
                  <Lightbulb size={23} />
                </div>

                <div className="business-insights-list">
                  {businessData.insights.map((insight, index) => (
                    <article
                      className="business-insight-card"
                      key={`${insight.title}-${index}`}
                    >
                      <div className="business-insight-header">
                        <div>
                          <span className="business-insight-category">
                            {insight.category}
                          </span>
                          <h4>{insight.title}</h4>
                        </div>

                        <span className={
                          `business-insight-priority ${getPriorityClass(insight.priority)}`
                        }>
                          {insight.priority} Priority
                        </span>
                      </div>

                      <div className="business-insight-description">
                        <strong>Observation</strong>
                        <p>{insight.description}</p>
                      </div>

                      <div className="business-insight-action">
                        <CheckCircle2 size={17} />
                        <div>
                          <strong>Recommended Action</strong>
                          <p>{insight.action}</p>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>

                <div className="business-data-note">
                  <Activity size={15} />
                  Based on {businessData.filtered_records?.toLocaleString('en-IN')}{' '}
                  of {businessData.dataset_records.toLocaleString('en-IN')}{' '}
                  integrated manufacturing records. Recommendations use
                  initial KPI-based rules.
                </div>

              </div>
            </>
          ) : (
            <div className="business-loading">
              <AlertTriangle size={26} />
              <p>Business intelligence data is currently unavailable.</p>
              <button
                type="button"
                className="reset-button"
                onClick={() => loadBusinessInsights(filters)}
              >
                Retry
              </button>
            </div>
          )}

        </section>

        {/* AI PREDICTION WORKSPACE */}
        <section className="workspace-grid" id="predictions">

          {/* INPUT FORM */}
          <div className="panel input-panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">MACHINE PARAMETERS</span>
                <h2>Machine Condition Input</h2>
                <p>Enter the current operating conditions.</p>
              </div>
              <Settings2 size={22} />
            </div>

            <form onSubmit={handleSubmit}>

              <div className="form-group">
                <label htmlFor="type">Product Type</label>
                <select
                  id="type"
                  name="type"
                  value={form.type}
                  onChange={handleChange}
                >
                  <option value="L">L - Low</option>
                  <option value="M">M - Medium</option>
                  <option value="H">H - High</option>
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="air_temperature_k">
                  <Thermometer size={15} />
                  Air Temperature (K)
                </label>
                <input
                  id="air_temperature_k"
                  name="air_temperature_k"
                  type="number"
                  min="0.01"
                  step="0.1"
                  value={form.air_temperature_k}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="process_temperature_k">
                  <Thermometer size={15} />
                  Process Temperature (K)
                </label>
                <input
                  id="process_temperature_k"
                  name="process_temperature_k"
                  type="number"
                  min="0.01"
                  step="0.1"
                  value={form.process_temperature_k}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="rotational_speed_rpm">
                  <RefreshCw size={15} />
                  Rotational Speed (RPM)
                </label>
                <input
                  id="rotational_speed_rpm"
                  name="rotational_speed_rpm"
                  type="number"
                  min="0.01"
                  step="1"
                  value={form.rotational_speed_rpm}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="torque_nm">
                  <Zap size={15} />
                  Torque (Nm)
                </label>
                <input
                  id="torque_nm"
                  name="torque_nm"
                  type="number"
                  min="0"
                  step="0.1"
                  value={form.torque_nm}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="tool_wear_min">
                  <Activity size={15} />
                  Tool Wear (Minutes)
                </label>
                <input
                  id="tool_wear_min"
                  name="tool_wear_min"
                  type="number"
                  min="0"
                  step="1"
                  value={form.tool_wear_min}
                  onChange={handleChange}
                  required
                />
              </div>

              {error && (
                <div className="error-message">
                  <AlertTriangle size={17} />
                  {error}
                </div>
              )}

              <div className="form-actions">
                <button
                  type="button"
                  className="reset-button"
                  onClick={resetForm}
                >
                  Reset
                </button>

                <button
                  type="submit"
                  className="predict-button"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <LoaderCircle className="spin" size={18} />
                      Analyzing...
                    </>
                  ) : (
                    <>
                      <BrainCircuit size={18} />
                      Predict Failure
                    </>
                  )}
                </button>
              </div>

            </form>
          </div>

          {/* RESULTS COLUMN */}
          <div className="results-column">

            {/* PREDICTION RESULT */}
            <div className="panel result-panel">
              <div className="panel-heading">
                <div>
                  <span className="eyebrow">PREDICTION OUTPUT</span>
                  <h2>AI Analysis Result</h2>
                </div>
                <Gauge size={23} />
              </div>

              {!result ? (
                <div className="empty-state">
                  <div className="empty-icon">
                    <BrainCircuit size={35} />
                  </div>
                  <h3>Awaiting Machine Data</h3>
                  <p>
                    Enter machine operating conditions and click
                    Predict Failure to generate an AI assessment.
                  </p>
                </div>
              ) : (
                <div className="prediction-result">

                  <div className={
                    result.prediction === 1
                      ? 'prediction-status danger'
                      : 'prediction-status safe'
                  }>
                    {result.prediction === 1 ? (
                      <AlertTriangle size={22} />
                    ) : (
                      <CheckCircle2 size={22} />
                    )}

                    <div>
                      <strong>{result.result}</strong>
                      <span>
                        {result.prediction === 1
                          ? 'Failure classification'
                          : 'Normal classification'}
                      </span>
                    </div>
                  </div>

                  <div className="probability-section">
                    <div className="probability-header">
                      <span>Failure Probability</span>
                      <strong>
                        {result.failure_probability_percentage}%
                      </strong>
                    </div>

                    <div className="probability-track">
                      <div
                        className="probability-fill"
                        style={{
                          width: `${result.failure_probability_percentage}%`
                        }}
                      />
                    </div>

                    <small>
                      Model-estimated probability for the failure class.
                    </small>
                  </div>

                </div>
              )}
            </div>

            {/* SHAP ANALYSIS */}
            <div className="panel shap-panel">
              <div className="panel-heading">
                <div>
                  <span className="eyebrow">EXPLAINABLE AI</span>
                  <h2>Feature Contributions</h2>
                  <p>Top factors influencing the model output.</p>
                </div>
                <BarChart3 size={23} />
              </div>

              {!result ? (
                <div className="chart-empty">
                  <BarChart3 size={31} />
                  <p>SHAP analysis will appear after prediction.</p>
                </div>
              ) : (
                <>
                  <div className="chart-legend">
                    <span>
                      <i className="legend-positive"></i>
                      Increases failure prediction
                    </span>
                    <span>
                      <i className="legend-negative"></i>
                      Decreases failure prediction
                    </span>
                  </div>

                  <div className="chart-container">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={chartData}
                        layout="vertical"
                        margin={{
                          top: 5,
                          right: 20,
                          left: 15,
                          bottom: 5
                        }}
                      >
                        <CartesianGrid
                          stroke="#30333c"
                          horizontal={false}
                        />

                        <XAxis
                          type="number"
                          stroke="#858995"
                          tick={{ fontSize: 11 }}
                        />

                        <YAxis
                          type="category"
                          dataKey="feature"
                          width={125}
                          stroke="#858995"
                          tick={{ fontSize: 11 }}
                        />

                        <Tooltip
                          cursor={{ fill: '#292c35' }}
                          contentStyle={{
                            background: '#1b1e26',
                            border: '1px solid #393d48',
                            borderRadius: '9px',
                            color: '#ffffff'
                          }}
                          formatter={(value) => [
                            Number(value).toFixed(6),
                            'SHAP value'
                          ]}
                        />

                        <Bar
                          dataKey="value"
                          radius={[0, 5, 5, 0]}
                          barSize={19}
                        >
                          {chartData.map((entry, index) => (
                            <Cell
                              key={`cell-${index}`}
                              fill={
                                entry.value >= 0
                                  ? '#ff8738'
                                  : '#55a6db'
                              }
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="explanation-list">
                    {chartData.map((item, index) => (
                      <div className="explanation-item" key={index}>
                        <div>
                          <strong>{item.feature}</strong>
                          <small>{item.impact}</small>
                        </div>
                        <span className={
                          item.value >= 0
                            ? 'positive-value'
                            : 'negative-value'
                        }>
                          {item.value > 0 ? '+' : ''}
                          {item.value.toFixed(4)}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>

          </div>
        </section>

        {/* MAINTENANCE INSIGHTS + PREDICTION HISTORY */}
        <div className="maintenance-history-layout">

          {/* MAINTENANCE INSIGHTS */}
          <section className="panel maintenance-panel">

            <div className="panel-heading">
              <div>
                <span className="eyebrow">OPERATIONAL INTELLIGENCE</span>
                <h2>Maintenance Insights</h2>
                <p>
                  Actionable maintenance recommendations based on saved
                  machine assessments.
                </p>
              </div>

              <div className="maintenance-heading-icon">
                <Lightbulb size={24} />
              </div>
            </div>

            {recommendationError && (
              <div className="error-message">
                <AlertTriangle size={17} />
                {recommendationError}
              </div>
            )}

            {recommendationLoading ? (
              <div className="chart-empty">
                <LoaderCircle className="spin" size={28} />
                <p>Generating maintenance insights...</p>
              </div>
            ) : assessments.length === 0 ? (
              <div className="maintenance-empty">
                <ClipboardCheck size={32} />
                <h3>No Maintenance Insights Yet</h3>
                <p>
                  Run a machine prediction to generate maintenance
                  recommendations.
                </p>
              </div>
            ) : (
              <>
                <div className="maintenance-summary">

                  <div className="maintenance-summary-card">
                    <span>TOTAL ASSESSMENTS</span>
                    <strong>{assessments.length}</strong>
                    <small>Saved machine assessments</small>
                  </div>

                  <div className="maintenance-summary-card">
                    <span>TOTAL RECOMMENDATIONS</span>
                    <strong>{totalRecommendations}</strong>
                    <small>Suggested operational actions</small>
                  </div>

                  <div className="maintenance-summary-card">
                    <span>HIGH-RISK ASSESSMENTS</span>
                    <strong>
                      {assessments.filter(
                        (item) => item.risk_level === 'High'
                      ).length}
                    </strong>
                    <small>Require closer attention</small>
                  </div>

                </div>

                <div className="maintenance-assessment-list">

                  {assessments.map((assessment) => (
                    <article
                      className="maintenance-assessment"
                      key={assessment.id}
                    >

                      <div className="maintenance-assessment-header">

                        <div className="maintenance-record">
                          <div className="maintenance-record-icon">
                            <Wrench size={19} />
                          </div>

                          <div>
                            <strong>Machine Assessment #{assessment.id}</strong>
                            <small>{formatDate(assessment.date)}</small>
                          </div>
                        </div>

                        <span className={
                          `maintenance-risk ${getPriorityClass(assessment.risk_level)}`
                        }>
                          {assessment.risk_level} Risk
                        </span>

                      </div>

                      <div className="maintenance-priority">
                        <ShieldAlert size={17} />
                        <div>
                          <span>Maintenance Priority</span>
                          <strong>{assessment.priority}</strong>
                        </div>
                      </div>

                      <div className="maintenance-result-meta">
                        <span>
                          Prediction: <strong>{assessment.result}</strong>
                        </span>
                        <span>
                          Failure probability:{' '}
                          <strong>
                            {assessment.failure_probability_percentage}%
                          </strong>
                        </span>
                      </div>

                      <div className="maintenance-recommendations">

                        {assessment.recommendations?.map(
                          (recommendation, index) => (
                            <div
                              className="maintenance-recommendation"
                              key={`${assessment.id}-${index}`}
                            >

                              <div className="recommendation-topline">
                                <div>
                                  <span className="recommendation-category">
                                    {recommendation.category}
                                  </span>
                                  <h3>{recommendation.title}</h3>
                                </div>

                                <span className={
                                  `recommendation-priority ${getPriorityClass(recommendation.priority)}`
                                }>
                                  {recommendation.priority}
                                </span>
                              </div>

                              <div className="recommendation-reason">
                                <strong>Why this matters</strong>
                                <p>{recommendation.reason}</p>
                              </div>

                              <div className="recommendation-action">
                                <CheckCircle2 size={17} />
                                <div>
                                  <strong>Suggested Action</strong>
                                  <p>{recommendation.action}</p>
                                </div>
                              </div>

                            </div>
                          )
                        )}

                      </div>

                    </article>
                  ))}

                </div>
              </>
            )}

          </section>

          {/* PREDICTION HISTORY */}
          <section className="panel history-panel">

            <div className="panel-heading">
              <div>
                <span className="eyebrow">RECENT ACTIVITY</span>
                <h2>Prediction History</h2>
                <p>Your saved machine failure assessments.</p>
              </div>

              <div className="history-heading-actions">
                <Clock size={23} />

                {history.length > 0 && (
                  <button
                    type="button"
                    className="reset-button"
                    onClick={clearHistory}
                    disabled={deletingPredictionId !== null}
                  >
                    Clear History
                  </button>
                )}
              </div>
            </div>

            {historyError && (
              <div className="error-message">
                <AlertTriangle size={17} />
                {historyError}
              </div>
            )}

            {historyLoading ? (
              <div className="chart-empty">
                <LoaderCircle className="spin" size={28} />
                <p>Loading saved prediction history...</p>
              </div>
            ) : history.length === 0 ? (
              <div className="chart-empty">
                <Activity size={30} />
                <p>
                  No prediction history yet. Run your first prediction.
                </p>
              </div>
            ) : (
              <div className="history-list">

                {history.map((item) => (
                  <div className="history-item" key={item.id}>

                    <div className="history-info">

                      <div className="history-title">
                        {item.prediction === 1 ? (
                          <AlertTriangle size={18} />
                        ) : (
                          <CheckCircle2 size={18} />
                        )}

                        <strong>{item.result}</strong>

                        <span className={
                          item.prediction === 1
                            ? 'history-status danger'
                            : 'history-status safe'
                        }>
                          {item.prediction === 1 ? 'Failure' : 'Normal'}
                        </span>
                      </div>

                      <div className="history-metadata">
                        <span>
                          <Hash size={13} />
                          ID #{item.id}
                        </span>

                        <span>
                          <CalendarDays size={13} />
                          {formatDate(item.date)}
                        </span>

                        <span>
                          <Cpu size={13} />
                          Type {item.inputs?.type || 'N/A'}
                        </span>
                      </div>

                      <small className="history-parameters">
                        Speed: {item.inputs?.rotational_speed_rpm ?? 'N/A'} RPM
                        {' · '}
                        Torque: {item.inputs?.torque_nm ?? 'N/A'} Nm
                        {' · '}
                        Tool Wear: {item.inputs?.tool_wear_min ?? 'N/A'} min
                      </small>

                    </div>

                    <div className="history-actions">

                      <div className="history-probability">
                        <strong>
                          {item.failure_probability_percentage ?? 0}%
                        </strong>
                        <small>Failure probability</small>
                      </div>

                      <div className="history-action-buttons">

                        <button
                          type="button"
                          className="view-details-button"
                          onClick={() => setSelectedHistoryItem(item)}
                        >
                          <Eye size={15} />
                          View Details
                        </button>

                        <button
                          type="button"
                          className="delete-history-button"
                          onClick={() => deletePrediction(item.id)}
                          disabled={deletingPredictionId !== null}
                          title={`Delete prediction #${item.id}`}
                          aria-label={`Delete prediction #${item.id}`}
                        >
                          {deletingPredictionId === item.id ? (
                            <LoaderCircle className="spin" size={16} />
                          ) : (
                            <Trash2 size={16} />
                          )}
                          {deletingPredictionId === item.id
                            ? 'Deleting...'
                            : 'Delete'}
                        </button>

                      </div>

                    </div>

                  </div>
                ))}

              </div>
            )}

          </section>

        </div>

        {/* HISTORY DETAILS MODAL */}
        {selectedHistoryItem && (
          <div
            className="history-modal-overlay"
            onClick={() => setSelectedHistoryItem(null)}
          >
            <div
              className="history-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="history-modal-title"
              onClick={(event) => event.stopPropagation()}
            >

              <div className="history-modal-header">
                <div>
                  <span className="eyebrow">PREDICTION RECORD</span>
                  <h2 id="history-modal-title">Assessment Details</h2>
                  <p>Prediction #{selectedHistoryItem.id}</p>
                </div>

                <button
                  type="button"
                  className="modal-close-button"
                  onClick={() => setSelectedHistoryItem(null)}
                  aria-label="Close details"
                >
                  <X size={21} />
                </button>
              </div>

              <div className="modal-result-banner">
                {selectedHistoryItem.prediction === 1 ? (
                  <AlertTriangle size={24} />
                ) : (
                  <CheckCircle2 size={24} />
                )}

                <div>
                  <strong>{selectedHistoryItem.result}</strong>
                  <span>{formatDate(selectedHistoryItem.date)}</span>
                </div>

                <span className={
                  selectedHistoryItem.prediction === 1
                    ? 'history-status danger'
                    : 'history-status safe'
                }>
                  {selectedHistoryItem.prediction === 1
                    ? 'Failure'
                    : 'Normal'}
                </span>
              </div>

              <div className="modal-probability">
                <span>Failure Probability</span>
                <strong>
                  {selectedHistoryItem.failure_probability_percentage ?? 0}%
                </strong>
              </div>

              <div className="modal-section">
                <h3>Machine Operating Parameters</h3>

                <div className="modal-input-grid">

                  <div className="modal-input-card">
                    <span>Product Type</span>
                    <strong>
                      {selectedHistoryItem.inputs?.type ?? 'N/A'}
                    </strong>
                  </div>

                  <div className="modal-input-card">
                    <span>Air Temperature</span>
                    <strong>
                      {selectedHistoryItem.inputs?.air_temperature_k ?? 'N/A'} K
                    </strong>
                  </div>

                  <div className="modal-input-card">
                    <span>Process Temperature</span>
                    <strong>
                      {selectedHistoryItem.inputs?.process_temperature_k ?? 'N/A'} K
                    </strong>
                  </div>

                  <div className="modal-input-card">
                    <span>Rotational Speed</span>
                    <strong>
                      {selectedHistoryItem.inputs?.rotational_speed_rpm ?? 'N/A'} RPM
                    </strong>
                  </div>

                  <div className="modal-input-card">
                    <span>Torque</span>
                    <strong>
                      {selectedHistoryItem.inputs?.torque_nm ?? 'N/A'} Nm
                    </strong>
                  </div>

                  <div className="modal-input-card">
                    <span>Tool Wear</span>
                    <strong>
                      {selectedHistoryItem.inputs?.tool_wear_min ?? 'N/A'} min
                    </strong>
                  </div>

                </div>
              </div>

              <div className="modal-section">
                <h3>SHAP Feature Explanations</h3>

                {selectedHistoryItem.explanation?.length > 0 ? (
                  <div className="modal-explanation-list">

                    {selectedHistoryItem.explanation.map((item, index) => (
                      <div
                        className="modal-explanation-item"
                        key={`${item.feature}-${index}`}
                      >
                        <div>
                          <strong>
                            {featureLabels[item.feature] || item.feature}
                          </strong>
                          <small>{item.impact}</small>
                        </div>

                        <span className={
                          item.shap_value >= 0
                            ? 'positive-value'
                            : 'negative-value'
                        }>
                          {item.shap_value > 0 ? '+' : ''}
                          {Number(item.shap_value).toFixed(5)}
                        </span>
                      </div>
                    ))}

                  </div>
                ) : (
                  <p className="modal-no-data">
                    No SHAP explanation is available for this record.
                  </p>
                )}
              </div>

              <div className="modal-footer">
                <span>
                  Saved prediction record · SQLite database
                </span>

                <button
                  type="button"
                  className="view-details-button"
                  onClick={() => setSelectedHistoryItem(null)}
                >
                  Close Details
                </button>
              </div>

            </div>
          </div>
        )}

        {/* FOOTER */}
        <footer className="footer">
          <span>OPSINTEL · AI BUSINESS OPERATIONS INTELLIGENCE</span>
          <span>POWERED BY RANDOM FOREST + SHAP</span>
        </footer>

      </main>
    </div>
  )
}

export default App
