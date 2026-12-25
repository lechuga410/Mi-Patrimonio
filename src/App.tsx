import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react'

import { useHashRoute } from './hooks/useHashRoute'

import { useNowTick } from './hooks/useNowTick'
import { FinancialImportDialog } from './components/FinancialImportDialog'
import { capImportedWithdrawals, type ImportedTransaction } from './lib/financialImport'
import { InvestmentsShowcase } from './components/InvestmentsShowcase'
import { Sidebar } from './sections/Sidebar'
import { DashboardView } from './sections/DashboardView'
import { AchievementsView } from './sections/AchievementsView'
import { TradingView } from './sections/TradingView'
import { InvestmentDetailView } from './sections/InvestmentDetailView'
import { NewInvestmentView } from './sections/NewInvestmentView'
import { MovementsView } from './sections/MovementsView'
import { withYieldChange } from './lib/yieldRates'
import { parseCopAmount } from './lib/currencyInput'
import { calculateInvestmentHistory, calculateInvestmentPerformance } from './lib/investmentPerformance'
import { principalForCut } from './lib/verifiedCut'
import { affectsInvestment, isDepositOutflow, isWithdrawalReceipt, resolveIncomeAccountId, signedFlowAmount, WITHDRAWAL_CATEGORY } from './lib/investmentFlows'
import {
  appendDailyInterestSnapshots,
  buildDailyInterestProjection,
  DAILY_INTEREST_STORAGE_KEY,
  estimateInvestmentBalanceNow,
  loadDailyInterestHistory,
} from './lib/dailyInterestHistory'
import type { DailyInterestSnapshot } from './lib/dailyInterestHistory'
import {
  completeReachedGoals,
  createPatrimonialGoal,
  loadPatrimonialGoals,
  removePatrimonialGoal,
  PATRIMONIAL_GOALS_STORAGE_KEY,
} from './lib/patrimonialGoals'
import type { PatrimonialGoal } from './lib/patrimonialGoals'
import {
  buildIncomeActivityBreakdown,
  buildPeriodBreakdown,
  calculateMovementSummary,
  calculatePortfolioSummary,
  createInvestment,
  createMovement,
  MOVEMENTS_STORAGE_KEY,
  STORAGE_KEY,
  migrateIncomeActivities,
  suggestMonthlyIncome,
} from './lib/finance'
import type { Investment, Movement } from './types'
import { formatLocalDate, formatLocalDateTime, dateBeforeMonths, formatPreciseCurrency } from './lib/format'
import { queueRemoteSave } from './lib/remoteState'
import { MIN_CHART_SPAN_MS, horizonStart, dailyInterestRangeFor, type ChartHorizon, type DailyInterestHorizon } from './lib/chartRanges'
import { loadCollection, investmentExamples, movementExamples } from './lib/collections'
import { applyValueDeltas, movementsToDelete, withDepositSource, withWithdrawalReceipt, resolveAvailableAccount } from './lib/investmentOps'
import { sections } from './lib/sections'
import { type SectionId, type AppRoute } from './lib/navigation'
import './styles/index.css'

const colors = ['#2459a6', '#557fc1', '#6b78b9', '#3182ce', '#8296b2', '#3d668f']

function App() {
  const [isImportOpen, setIsImportOpen] = useState(false)

  const [investments, setInvestments] = useState<Investment[]>(() => loadCollection(STORAGE_KEY, investmentExamples))

  const [movements, setMovements] = useState<Movement[]>(() => loadCollection(MOVEMENTS_STORAGE_KEY, movementExamples))

  const [dailyInterestHistory, setDailyInterestHistory] = useState<DailyInterestSnapshot[]>(loadDailyInterestHistory)

  const [patrimonialGoals, setPatrimonialGoals] = useState<PatrimonialGoal[]>(loadPatrimonialGoals)

  const now = useNowTick(useCallback((key: string) => {

    if (key === STORAGE_KEY) setInvestments(loadCollection(STORAGE_KEY, investmentExamples))

    if (key === MOVEMENTS_STORAGE_KEY) setMovements(loadCollection(MOVEMENTS_STORAGE_KEY, movementExamples))

    if (key === DAILY_INTEREST_STORAGE_KEY) setDailyInterestHistory(loadDailyInterestHistory())

  }, []))

  const { route, setRoute } = useHashRoute()

  const activeSection = route.section



  const [period, setPeriod] = useState(6)
  const [historyFilter, setHistoryFilter] = useState<'all' | 'income' | 'expense'>('all')
  const [balanceChartHorizon, setBalanceChartHorizon] = useState<ChartHorizon>('1')
  const [balanceCustomStart, setBalanceCustomStart] = useState(() => formatLocalDate(dateBeforeMonths(now, 12)))
  const [balanceCustomEnd, setBalanceCustomEnd] = useState(() => formatLocalDate(now))
  const [breakdownChartHorizon, setBreakdownChartHorizon] = useState<ChartHorizon>('1')
  const [breakdownCustomStart, setBreakdownCustomStart] = useState(() => formatLocalDate(dateBeforeMonths(now, 12)))
  const [breakdownCustomEnd, setBreakdownCustomEnd] = useState(() => formatLocalDate(now))
  const [dailyInterestHorizon, setDailyInterestHorizon] = useState<DailyInterestHorizon>('30')
  const [dailyInterestCustomStart, setDailyInterestCustomStart] = useState(() => formatLocalDate(dateBeforeMonths(now, 1)))
  const [dailyInterestCustomEnd, setDailyInterestCustomEnd] = useState(() => formatLocalDate(now))
  const [formMessage, setFormMessage] = useState('')
  const [verifiedBalanceInput, setVerifiedBalanceInput] = useState('')
  const [verifiedAtInput, setVerifiedAtInput] = useState(() => formatLocalDateTime(now))
  const [verifiedEarnedInput, setVerifiedEarnedInput] = useState('')
  const [investmentForm, setInvestmentForm] = useState({
    name: '',
    institution: '',
    type: 'Inversión',
    annualYield: '',
    status: 'real' as Investment['status'],
    date: formatLocalDate(now),
    openingTime: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
  })
  const [movementForm, setMovementForm] = useState(() => ({
    title: '',
    amount: '',
    category: '',
    incomeActivity: 'Empleo',
    direction: 'income' as Movement['direction'],
    investmentId: '',
    destinationInvestmentId: '',
    sourceInvestmentId: '',
    date: formatLocalDate(now),
    time: '',
  }))
  const [goalTarget, setGoalTarget] = useState('')
  const navigateTo = (section: SectionId, investmentId?: string) => {
    const nextRoute: AppRoute = section === 'investment-detail' && investmentId
      ? { section, investmentId }
      : { section }
    const hash = nextRoute.investmentId
      ? `#/investment/${encodeURIComponent(nextRoute.investmentId)}`
      : `#/${nextRoute.section}`
    if (window.location.hash !== hash) window.location.hash = hash
    setRoute(nextRoute)
    setFormMessage('')
  }

  const todayKey = formatLocalDate(now)
  const dailyInterestWithAppendedSnapshots = useMemo(
    () => appendDailyInterestSnapshots(investments, movements, dailyInterestHistory, new Date(`${todayKey}T12:00:00`)),
    [dailyInterestHistory, investments, movements, todayKey],
  )

  useEffect(() => {
    try {
      const serialized = JSON.stringify(dailyInterestWithAppendedSnapshots)
      if (serialized === localStorage.getItem(DAILY_INTEREST_STORAGE_KEY)) return
      localStorage.setItem(DAILY_INTEREST_STORAGE_KEY, serialized)
    } catch (error) {
      console.error('No se pudo guardar el historial permanente de intereses diarios.', error)
      const timeout = window.setTimeout(() => {
        setFormMessage('No se pudo guardar el historial diario en este navegador. Las cuentas y movimientos no se modificaron.')
      }, 0)
      return () => window.clearTimeout(timeout)
    }
  }, [dailyInterestWithAppendedSnapshots])

  // Guardado en la base de datos: cada cambio se envía al puente /api/state con un
  // pequeño retardo que agrupa las ráfagas (registrar un movimiento toca varias listas).
  useEffect(() => {
    queueRemoteSave({
      investments,
      movements,
      goals: patrimonialGoals,
      dailyInterest: dailyInterestWithAppendedSnapshots,
    })
  }, [investments, movements, patrimonialGoals, dailyInterestWithAppendedSnapshots])

  useEffect(() => {
    const migrated = migrateIncomeActivities(movements)
    if (migrated === movements) return
    persistMovements(migrated)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- persistMovements no cambia entre renders
  }, [movements])

  const investmentPerformances = useMemo(
    () => new Map(investments.map((investment) => [
      investment.id,
      calculateInvestmentPerformance(investment, movements, now),
    ])),
    [investments, movements, now],
  )
  const currentInvestments = useMemo(
    () => investments.map((investment) => {
      const performance = investmentPerformances.get(investment.id)!
      return { ...investment, value: performance.currentValue, growth: performance.earned, monthlyIncome: performance.monthlyEstimate }
    }),
    [investments, investmentPerformances],
  )
  const summary = useMemo(() => calculatePortfolioSummary(currentInvestments), [currentInvestments])
  const incomeSuggestion = useMemo(() => suggestMonthlyIncome(movements), [movements])
  const movementSummary = useMemo(() => calculateMovementSummary(movements), [movements])
  const monthlyBreakdown = useMemo(() => buildPeriodBreakdown(movements, period, now), [movements, period, now])
  const incomeActivityBreakdown = useMemo(
    () => buildIncomeActivityBreakdown(movements, period, now),
    [movements, period, now],
  )
  const totalPeriodIncome = incomeActivityBreakdown.reduce((total, item) => total + item.amount, 0)
  const activePatrimonialGoal = patrimonialGoals.find((goal) => !goal.achievedAt)
  const goalAmount = activePatrimonialGoal?.targetAmount ?? 0
  const goalGap = Math.max(goalAmount - summary.totalPatrimonio, 0)
  const filteredMovements = useMemo(
    () =>
      movements
        .filter((movement) => historyFilter === 'all' || movement.direction === historyFilter)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [historyFilter, movements],
  )
  const incomeActivities = useMemo(
    () => [...new Set(movements
      .filter((movement) => movement.direction === 'income')
      .map((movement) => movement.incomeActivity?.trim() || 'Empleo'))],
    [movements],
  )
  const investmentDistribution = useMemo(
    () => currentInvestments.map((investment, index) => ({
      label: investment.name,
      value: summary.totalPatrimonio ? Number(((investment.value / summary.totalPatrimonio) * 100).toFixed(1)) : 0,
      color: investment.accent || colors[index % colors.length],
    })),
    [currentInvestments, summary.totalPatrimonio],
  )
  const selectedInvestmentRecord = investments.find((investment) => investment.id === route.investmentId)
  const selectedInvestment = currentInvestments.find((investment) => investment.id === route.investmentId)
  const selectedPerformance = selectedInvestmentRecord
    ? investmentPerformances.get(selectedInvestmentRecord.id)
    : undefined
  const balanceChartRange = useMemo(() => {
    if (balanceChartHorizon !== 'custom') {
      const startAt = horizonStart(balanceChartHorizon, now)
      return now.getTime() - startAt >= MIN_CHART_SPAN_MS ? { startAt, endAt: now.getTime() } : undefined
    }

    const start = new Date(`${balanceCustomStart}T00:00:00`)
    const end = new Date(`${balanceCustomEnd}T00:00:00`)
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) return undefined
    const startAt = start.getTime()
    const today = formatLocalDate(now)
    const endAt = balanceCustomEnd === today
      ? now.getTime()
      : new Date(end.getFullYear(), end.getMonth(), end.getDate(), 23, 59, 59, 999).getTime()
    if (balanceCustomStart >= balanceCustomEnd || endAt > now.getTime()) return undefined
    const clampedStart = startAt
    return endAt - clampedStart >= MIN_CHART_SPAN_MS ? { startAt: clampedStart, endAt } : undefined
  }, [balanceChartHorizon, balanceCustomEnd, balanceCustomStart, now])
  const breakdownChartRange = useMemo(() => {
    if (breakdownChartHorizon !== 'custom') {
      const startAt = horizonStart(breakdownChartHorizon, now)
      return now.getTime() - startAt >= MIN_CHART_SPAN_MS ? { startAt, endAt: now.getTime() } : undefined
    }

    const start = new Date(`${breakdownCustomStart}T00:00:00`)
    const end = new Date(`${breakdownCustomEnd}T00:00:00`)
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) return undefined
    const startAt = start.getTime()
    const today = formatLocalDate(now)
    const endAt = breakdownCustomEnd === today
      ? now.getTime()
      : new Date(end.getFullYear(), end.getMonth(), end.getDate(), 23, 59, 59, 999).getTime()
    if (breakdownCustomStart >= breakdownCustomEnd || endAt > now.getTime()) return undefined
    const clampedStart = startAt
    return endAt - clampedStart >= MIN_CHART_SPAN_MS ? { startAt: clampedStart, endAt } : undefined
  }, [breakdownChartHorizon, breakdownCustomEnd, breakdownCustomStart, now])
  const balanceHistory = useMemo(
    () => selectedInvestmentRecord && balanceChartRange
      ? calculateInvestmentHistory(selectedInvestmentRecord, movements, balanceChartRange.startAt, balanceChartRange.endAt)
      : [],
    [balanceChartRange, movements, selectedInvestmentRecord],
  )
  const breakdownHistory = useMemo(
    () => selectedInvestmentRecord && breakdownChartRange
      ? calculateInvestmentHistory(selectedInvestmentRecord, movements, breakdownChartRange.startAt, breakdownChartRange.endAt)
      : [],
    [breakdownChartRange, movements, selectedInvestmentRecord],
  )
  const dailyInterestRange = useMemo(
    () => dailyInterestRangeFor(dailyInterestHorizon, now, dailyInterestCustomStart, dailyInterestCustomEnd),
    [dailyInterestCustomEnd, dailyInterestCustomStart, dailyInterestHorizon, now],
  )
  const visibleDailyInterest = useMemo(
    () => selectedInvestmentRecord && dailyInterestRange
      ? dailyInterestWithAppendedSnapshots.filter((snapshot) =>
        snapshot.investmentId === selectedInvestmentRecord.id
        && snapshot.date >= dailyInterestRange.startDate
        && snapshot.date <= dailyInterestRange.endDate,
      )
      : [],
    [dailyInterestRange, dailyInterestWithAppendedSnapshots, selectedInvestmentRecord],
  )
  const longTermCurrentBalance = selectedInvestmentRecord
    ? estimateInvestmentBalanceNow(selectedInvestmentRecord, movements, dailyInterestWithAppendedSnapshots, now)
    : 0
  const longTermProjection = selectedInvestmentRecord
    ? buildDailyInterestProjection(longTermCurrentBalance, selectedInvestmentRecord.annualYield)
    : []
  const investmentMovements = useMemo(
    () => movements
      .filter((movement) => movement.investmentId === route.investmentId)
      .sort((left, right) => `${right.date}T${right.time ?? '00:00'}`.localeCompare(`${left.date}T${left.time ?? '00:00'}`)),
    [movements, route.investmentId],
  )
  const investmentContributions = investmentMovements.reduce(
    (total, movement) => total + (affectsInvestment(movement) ? signedFlowAmount(movement) : 0),
    0,
  )

  const persistInvestments = (next: Investment[]): boolean => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch (error) {
      console.error('No se pudieron guardar las inversiones. No se aplicó el cambio.', error)
      setFormMessage('No se pudieron guardar los cambios de inversión en este navegador. No se modificó la lista guardada.')
      return false
    }
    setInvestments(next)
    return true
  }

  useEffect(() => {
    const updatedGoals = completeReachedGoals(patrimonialGoals, summary.totalPatrimonio, now.toISOString())
    if (!updatedGoals.some((goal, index) => goal.achievedAt !== patrimonialGoals[index]?.achievedAt)) return
    const timeout = window.setTimeout(() => {
      try {
        localStorage.setItem(PATRIMONIAL_GOALS_STORAGE_KEY, JSON.stringify(updatedGoals))
        setPatrimonialGoals(updatedGoals)
        setFormMessage('¡Meta patrimonial alcanzada! El hito quedó guardado con fecha y hora.')
      } catch (error) {
        console.error('Se alcanzó una meta, pero no se pudo guardar el hito localmente.', error)
        setFormMessage('El saldo llegó a la meta, pero no se pudo guardar la fecha del hito. Revisa el espacio disponible del navegador.')
      }
    }, 0)
    return () => window.clearTimeout(timeout)
  }, [now, patrimonialGoals, summary.totalPatrimonio])

  const persistMovements = (next: Movement[]): boolean => {
    try {
      localStorage.setItem(MOVEMENTS_STORAGE_KEY, JSON.stringify(next))
      setMovements(next)
      return true
    } catch (error) {
      console.error('No se pudieron guardar los movimientos. No se aplicó el cambio.', error)
      setFormMessage('No se pudieron guardar los movimientos en este navegador. No se modificó el historial guardado.')
      return false
    }
  }

  const addPatrimonialGoal = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (activePatrimonialGoal) {
      setFormMessage('Alcanza tu hito actual antes de fijar la siguiente meta.')
      return
    }
    const targetAmount = Number(goalTarget)
    if (!Number.isFinite(targetAmount) || targetAmount <= summary.totalPatrimonio) {
      setFormMessage('La nueva meta debe ser mayor que tu patrimonio actual.')
      return
    }
    const nextGoals = [...patrimonialGoals, createPatrimonialGoal(targetAmount)]
    try {
      localStorage.setItem(PATRIMONIAL_GOALS_STORAGE_KEY, JSON.stringify(nextGoals))
      setPatrimonialGoals(nextGoals)
      setGoalTarget('')
      setFormMessage('Meta fijada. Ya está marcada en tu ruta patrimonial.')
    } catch (error) {
      console.error('No se pudo guardar la nueva meta patrimonial.', error)
      setFormMessage('No se pudo guardar la meta. Tus cuentas y movimientos no se modificaron.')
    }
  }

  const deletePatrimonialGoal = (goalId: string) => {
    const goal = patrimonialGoals.find((item) => item.id === goalId)
    if (!goal) return
    if (!window.confirm(`¿Eliminar la meta de ${formatPreciseCurrency(goal.targetAmount)}? Esta acción no se puede deshacer.`)) return
    const nextGoals = removePatrimonialGoal(patrimonialGoals, goalId)
    if (nextGoals === patrimonialGoals) return
    try {
      localStorage.setItem(PATRIMONIAL_GOALS_STORAGE_KEY, JSON.stringify(nextGoals))
      setPatrimonialGoals(nextGoals)
      setFormMessage('Meta eliminada. Puedes fijar una nueva cuando quieras.')
    } catch (error) {
      console.error('No se pudo eliminar la meta patrimonial.', error)
      setFormMessage('No se pudo eliminar la meta en este navegador. Tus cuentas y movimientos no se modificaron.')
    }
  }

  const saveVerifiedBalance = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedInvestmentRecord) return
    const balance = parseCopAmount(verifiedBalanceInput)
    const verifiedDate = new Date(verifiedAtInput)
    if (balance === undefined || balance < 0 || !Number.isFinite(verifiedDate.getTime())) {
      setFormMessage('Ingresa el saldo confirmado por Nu y una fecha y hora válidas.')
      return
    }
    if (verifiedDate.getTime() > Date.now()) {
      setFormMessage('La fecha de corte no puede estar en el futuro.')
      return
    }

    const verifiedAt = verifiedDate.toISOString()
    const recordedContributions = movements
      .filter((movement) =>
        movement.investmentId === selectedInvestmentRecord.id
        && affectsInvestment(movement)
        && new Date(`${movement.date}T${movement.time || '12:00'}:00`).getTime() <= verifiedDate.getTime(),
      )
      .reduce((total, movement) => total + signedFlowAmount(movement), 0)
    // Si el usuario declara el rendimiento que le muestra su banco, el resto es capital:
    // así la app no inventa rendimiento ni "salta" hacia adelante (ver lib/verifiedCut.ts).
    const earned = parseCopAmount(verifiedEarnedInput)
    const verifiedPrincipal = principalForCut({
      balance,
      earned,
      recordedContributions,
      storedValue: selectedInvestmentRecord.value,
    })
    const updatedInvestments = investments.map((investment) => investment.id === selectedInvestmentRecord.id
      ? { ...investment, verifiedBalance: balance, verifiedAt, verifiedPrincipal }
      : investment)
    if (!persistInvestments(updatedInvestments)) return
    setVerifiedBalanceInput('')
    setVerifiedEarnedInput('')
    setVerifiedAtInput(formatLocalDateTime(new Date()))
    setFormMessage(`Saldo confirmado guardado: ${formatPreciseCurrency(balance)}`
      + (typeof earned === 'number' ? ` · rendimiento declarado: ${formatPreciseCurrency(earned)}` : '')
      + `. Capital sin rendimiento: ${formatPreciseCurrency(verifiedPrincipal)}.`)
  }

  const changeYieldRate = (investmentId: string, rate: number) => {
    const changedAt = Date.now()
    // Parte de lo guardado en disco para no pisar cambios hechos desde otra pestaña.
    const stored = loadCollection<Investment>(STORAGE_KEY, investmentExamples)
    const base = stored.some((investment) => investment.id === investmentId) ? stored : investments
    persistInvestments(base.map((investment) => investment.id === investmentId
      ? withYieldChange(investment, rate, changedAt)
      : investment))
  }

  const deleteInvestment = (investmentId: string) => {
    const investment = investments.find((item) => item.id === investmentId)
    if (!investment || !window.confirm(`¿Eliminar "${investment.name}"? Esta acción no se puede deshacer.`)) return
    if (!persistInvestments(investments.filter((investment) => investment.id !== investmentId))) return
    persistMovements(movements.map((movement) =>
      movement.investmentId === investmentId ? { ...movement, investmentId: undefined } : movement,
    ))
    navigateTo('investments')
  }

  const deleteMovement = (movement: Movement) => {
    if (!window.confirm(`¿Eliminar el movimiento "${movement.title}"? Esta acción no se puede deshacer.`)) return
    const removed = movementsToDelete(movements, movement)
    const removedIds = new Set(removed.map((item) => item.id))
    if (!persistMovements(movements
      .filter((item) => !removedIds.has(item.id))
      .map((item) => item.relatedMovementId && removedIds.has(item.relatedMovementId)
        ? { ...item, relatedMovementId: undefined }
        : item))) return

    const deltas = new Map<string, number>()
    for (const item of removed) {
      if (item.investmentId && affectsInvestment(item)) {
        deltas.set(item.investmentId, (deltas.get(item.investmentId) ?? 0) - signedFlowAmount(item))
      }
    }
    if (deltas.size) persistInvestments(applyValueDeltas(investments, deltas))
  }

  const addInvestment = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const annualYield = Number(investmentForm.annualYield) || 0
    if (!investmentForm.name.trim() || annualYield < 0 || !investmentForm.date || !investmentForm.openingTime) {
      setFormMessage('Ingresa el nombre y la fecha y hora de apertura. El rendimiento no puede ser negativo.')
      return
    }

    const investment = createInvestment({
      name: investmentForm.name.trim(),
      institution: investmentForm.institution.trim() || 'Sin institución',
      type: investmentForm.type,
      annualYield,
      status: investmentForm.status,
      date: investmentForm.date,
      openingTime: investmentForm.openingTime,
    })
    if (!persistInvestments([investment, ...investments])) return
    setInvestmentForm({
      name: '',
      institution: '',
      type: 'Inversión',
      annualYield: '',
      status: 'real',
      date: formatLocalDate(new Date()),
      openingTime: `${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}`,
    })
    setFormMessage('Inversión guardada.')
    navigateTo('investments')
  }

  const addMovement = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const amount = parseCopAmount(movementForm.amount) ?? Number.NaN
    if (!movementForm.title.trim() || !Number.isFinite(amount) || amount <= 0 || !movementForm.date) {
      setFormMessage('Ingresa una descripción, una fecha y un monto válido mayor que cero (ej. 3.209,78).')
      return
    }

    const flowFlowAccountId = resolveIncomeAccountId(movementForm.investmentId, currentInvestments)
    const flowAccountId = movementForm.direction === 'income'
      ? flowFlowAccountId
      : movementForm.investmentId || undefined
    const isWithdrawal = movementForm.direction === 'withdrawal'
    if (isWithdrawal) {
      const source = currentInvestments.find((investment) => investment.id === flowAccountId)
      if (!source) {
        setFormMessage('Selecciona la inversión de la que retiras el dinero.')
        return
      }
      if (amount > source.value + 0.005) {
        setFormMessage(`El retiro supera el saldo actual de ${source.name} (${formatPreciseCurrency(source.value)}).`)
        return
      }
    }

    const nowTime = new Date()
    const time = /^\d{2}:\d{2}$/.test(movementForm.time)
      ? movementForm.time
      : flowAccountId && movementForm.date === formatLocalDate(nowTime)
      ? `${String(nowTime.getHours()).padStart(2, '0')}:${String(nowTime.getMinutes()).padStart(2, '0')}`
      : undefined
    const movement = createMovement({
      title: movementForm.title.trim(),
      amount,
      direction: movementForm.direction,
      category: movementForm.category.trim() || (isWithdrawal ? WITHDRAWAL_CATEGORY : 'Sin categoría'),
      incomeActivity: movementForm.direction === 'income'
        ? movementForm.incomeActivity.trim() || 'Empleo'
        : undefined,
      date: movementForm.date,
      time,
      investmentId: ['income', 'transfer', 'withdrawal', 'expense'].includes(movementForm.direction) ? flowAccountId : undefined,
    })
    const resolvedNew = resolveAvailableAccount(investments, isWithdrawal
      ? withWithdrawalReceipt(movement, movementForm.destinationInvestmentId || undefined)
      : movementForm.direction === 'transfer'
        ? withDepositSource(movement, movementForm.sourceInvestmentId || undefined)
        : [movement])
    const created = resolvedNew.movements
    const deltas = new Map<string, number>()
    for (const item of created) {
      if (item.investmentId && affectsInvestment(item)) {
        deltas.set(item.investmentId, (deltas.get(item.investmentId) ?? 0) + signedFlowAmount(item))
      }
    }
    if ((deltas.size || resolvedNew.investments !== investments) && !persistInvestments(applyValueDeltas(resolvedNew.investments, deltas))) return
    if (!persistMovements([...created, ...movements])) return
    setMovementForm({ title: '', amount: '', category: '', incomeActivity: 'Empleo', direction: 'income', investmentId: '', destinationInvestmentId: '', sourceInvestmentId: '', date: formatLocalDate(new Date()), time: '' })
    setFormMessage(isWithdrawal ? 'Retiro registrado y saldos actualizados.' : 'Movimiento registrado.')
  }
  // Fondo para el trading: es una cuenta más del patrimonio, así que el aporte usa exactamente
  // el mismo par de movimientos que un "Aporte a inversión" (sale de una cuenta, entra al fondo).
  const crearFondoTrading = () => {
    if (investments.some((inversion) => inversion.type === 'Trading')) {
      setFormMessage('Ya tienes un fondo para el trading.')
      return
    }
    const fondo: Investment = {
      id: globalThis.crypto?.randomUUID?.() ?? `fondo-trading-${Date.now()}`,
      name: 'Fondo para el trading',
      institution: 'MetaTrader 5',
      type: 'Trading',
      value: 0,
      growth: 0,
      monthlyIncome: 0,
      annualYield: 0,
      status: 'real',
      accent: '#c9a227',
      date: formatLocalDate(new Date()),
    }
    if (persistInvestments([...investments, fondo])) {
      setFormMessage('Fondo para el trading creado. Pásale plata desde tu saldo cuando quieras.')
    }
  }

  const aportarFondoTrading = (monto: number, origen: string) => {
    const fondo = investments.find((inversion) => inversion.type === 'Trading')
    if (!fondo) {
      setFormMessage('Primero crea el fondo para el trading.')
      return
    }
    if (!Number.isFinite(monto) || monto <= 0) {
      setFormMessage('El aporte al fondo tiene que ser mayor que cero.')
      return
    }
    const fuente = investments.find((inversion) => inversion.id === origen)
    if (fuente && monto > fuente.value + 0.005) {
      setFormMessage(`El aporte supera el saldo de ${fuente.name} (${formatPreciseCurrency(fuente.value)}).`)
      return
    }
    const movimiento = createMovement({
      title: 'Aporte al fondo de trading',
      amount: monto,
      direction: 'transfer',
      category: 'Aporte a inversión',
      date: formatLocalDate(new Date()),
      investmentId: fondo.id,
    })
    const resuelto = resolveAvailableAccount(investments, withDepositSource(movimiento, origen || undefined))
    const deltas = new Map<string, number>()
    for (const item of resuelto.movements) {
      if (item.investmentId && affectsInvestment(item)) {
        deltas.set(item.investmentId, (deltas.get(item.investmentId) ?? 0) + signedFlowAmount(item))
      }
    }
    if (deltas.size && !persistInvestments(applyValueDeltas(resuelto.investments, deltas))) return
    if (!persistMovements([...resuelto.movements, ...movements])) return
    setFormMessage(
      `Aporte de ${formatPreciseCurrency(monto)} al fondo de trading. Se descontó de ${fuente?.name ?? 'tu saldo principal'}.`,
    )
  }

  const exportData = () => {
    const blob = new Blob(
      [JSON.stringify({ exportedAt: new Date().toISOString(), investments, movements, patrimonialGoals, dailyInterestHistory: dailyInterestWithAppendedSnapshots }, null, 2)],
      { type: 'application/json' },
    )
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'rastreo-patrimonial.json'
    link.click()
    URL.revokeObjectURL(url)
  }

  const importTransactions = (transactions: ImportedTransaction[]) => {
    const prepared = capImportedWithdrawals(
      transactions,
      new Map(currentInvestments.map((investment) => [investment.id, investment.value])),
    )
    const imported = prepared.map((transaction) => createMovement({
      title: transaction.title.trim(),
      amount: Number(transaction.amount),
      direction: transaction.direction,
      category: transaction.category.trim() || 'Sin categoría',
      incomeActivity: transaction.direction === 'income'
        ? transaction.incomeActivity?.trim() || 'Empleo'
        : undefined,
      date: transaction.date,
      time: transaction.time || undefined,
      investmentId: transaction.direction === 'income'
        ? resolveIncomeAccountId(transaction.investmentId, investments)
        : ['transfer', 'withdrawal', 'expense'].includes(transaction.direction) ? transaction.investmentId : undefined,
      sourceFile: transaction.sourceFile,
    }))
    const importedMovementIds = new Map(
      prepared.map((transaction, index) => [transaction.id, imported[index].id]),
    )
    const resolvedImport = resolveAvailableAccount(investments, imported.flatMap((movement, index) => {
      const relatedTransactionId = prepared[index].relatedTransactionId
      const relatedMovementId = relatedTransactionId ? importedMovementIds.get(relatedTransactionId) : undefined
      const base = relatedMovementId ? { ...movement, relatedMovementId } : movement
      return base.direction === 'withdrawal'
        ? withWithdrawalReceipt(base, transactions[index].destinationInvestmentId)
        : base.direction === 'transfer'
          ? withDepositSource(base, transactions[index].sourceInvestmentId)
          : [base]
    }))
    const importedWithRelations = resolvedImport.movements
    const deltas = new Map<string, number>()
    for (const movement of importedWithRelations) {
      if (movement.investmentId && affectsInvestment(movement)) {
        deltas.set(movement.investmentId, (deltas.get(movement.investmentId) ?? 0) + signedFlowAmount(movement))
      }
    }
    if ((deltas.size || resolvedImport.investments !== investments) && !persistInvestments(applyValueDeltas(resolvedImport.investments, deltas))) return
    if (!persistMovements([...importedWithRelations, ...movements])) return
    setIsImportOpen(false)
    const withdrawalCount = importedWithRelations.filter((movement) => movement.direction === 'withdrawal' && movement.investmentId).length
    const assignedCount = importedWithRelations.filter((movement) => movement.investmentId && movement.direction !== 'withdrawal' && !isWithdrawalReceipt(movement) && !isDepositOutflow(movement)).length
    const unassigned = importedWithRelations.filter((movement) =>
      !movement.investmentId
      && (movement.direction === 'transfer' || movement.direction === 'expense'),
    ).length
    const notes = [
      assignedCount ? `${assignedCount} movimiento(s) aplicado(s) a tus cuentas` : '',
      unassigned ? `${unassigned} sin cuenta asignada (no cambiaron saldos): asígnala al importar` : '',
      withdrawalCount ? `${withdrawalCount} retiro(s) descontado(s) de tus inversiones` : '',
      transactions.length > prepared.length ? `${transactions.length - prepared.length} retiro(s) descartado(s) por superar el saldo disponible` : '',
    ].filter(Boolean)
    setFormMessage(`${imported.length} movimiento(s) importado(s)${notes.length ? `; ${notes.join('; ')}` : ''}.`)
  }
  const portfolioInvestments = currentInvestments.filter((investment) => investment.type.toLowerCase() !== 'disponible')
  const hasData = investments.length > 0 || movements.length > 0 || dailyInterestWithAppendedSnapshots.length > 0
  const hasCashflow = movements.some((movement) => movement.direction === 'income' || movement.direction === 'expense')
  const activeTitle = activeSection === 'dashboard'
    ? 'Resumen de tu patrimonio'
    : activeSection === 'investment-detail'
      ? selectedInvestment?.name ?? 'Inversiones'
      : sections.find((section) => section.id === activeSection)?.label ?? 'Dashboard'

  return (
    <div className="app-shell">
      <Sidebar
        activeSection={activeSection}
        navigateTo={navigateTo}
        onOpenImport={() => setIsImportOpen(true)}
        onExport={exportData}
        hasData={hasData}
        now={now}
      />

      <main className="main-panel">
        <header className="topbar">
          <div className="topbar-heading">
            <p className="eyebrow">RASTREO PATRIMONIAL <span>·</span> {new Intl.DateTimeFormat('es-CO', { dateStyle: 'long' }).format(now)}</p>
            <h1>{activeTitle}</h1>
          </div>
        </header>

        {formMessage && <div className="feedback" role="status">{formMessage}<button type="button" onClick={() => setFormMessage('')} aria-label="Cerrar aviso">×</button></div>}

        {activeSection === 'dashboard' && (
          <DashboardView
            investments={investments}
            movements={movements}
            currentInvestments={currentInvestments}
            summary={summary}
            movementSummary={movementSummary}
            monthlyBreakdown={monthlyBreakdown}
            incomeActivityBreakdown={incomeActivityBreakdown}
            totalPeriodIncome={totalPeriodIncome}
            investmentDistribution={investmentDistribution}
            patrimonialGoals={patrimonialGoals}
            activePatrimonialGoal={activePatrimonialGoal}
            goalAmount={goalAmount}
            goalGap={goalGap}
            goalTarget={goalTarget}
            setGoalTarget={setGoalTarget}
            addPatrimonialGoal={addPatrimonialGoal}
            onDeleteGoal={deletePatrimonialGoal}
            hasData={hasData}
            hasCashflow={hasCashflow}
            period={period}
            setPeriod={setPeriod}
            navigateTo={navigateTo}
            now={now}
            incomeSuggestion={incomeSuggestion}
          />
        )}

        {activeSection === 'investments' && <section className="section-view investments-view">
          <InvestmentsShowcase
            investments={portfolioInvestments}
            performances={investmentPerformances}
            onOpen={(investmentId) => navigateTo('investment-detail', investmentId)}
            onCreate={() => navigateTo('new-investment')}
          />
        </section>}

        {activeSection === 'trading' && (
          <TradingView
            investments={currentInvestments}
            fondo={currentInvestments.find((inversion) => inversion.type === 'Trading')}
            onCrearFondo={crearFondoTrading}
            onAportarFondo={aportarFondoTrading}
          />
        )}

        {activeSection === 'achievements' && (
          <AchievementsView
            investments={currentInvestments}
            movements={movements}
            dailyInterest={dailyInterestHistory}
            totalPatrimonio={summary.totalPatrimonio}
            now={now}
          />
        )}

        {activeSection === 'investment-detail' && selectedInvestment && (
          <InvestmentDetailView
            selectedInvestment={selectedInvestment}
            selectedInvestmentRecord={selectedInvestmentRecord}
            selectedPerformance={selectedPerformance}
            investmentContributions={investmentContributions}
            investmentMovements={investmentMovements}
            balanceHistory={balanceHistory}
            balanceChartRange={balanceChartRange}
            balanceChartHorizon={balanceChartHorizon}
            setBalanceChartHorizon={setBalanceChartHorizon}
            balanceCustomStart={balanceCustomStart}
            setBalanceCustomStart={setBalanceCustomStart}
            balanceCustomEnd={balanceCustomEnd}
            setBalanceCustomEnd={setBalanceCustomEnd}
            breakdownHistory={breakdownHistory}
            breakdownChartRange={breakdownChartRange}
            breakdownChartHorizon={breakdownChartHorizon}
            setBreakdownChartHorizon={setBreakdownChartHorizon}
            breakdownCustomStart={breakdownCustomStart}
            setBreakdownCustomStart={setBreakdownCustomStart}
            breakdownCustomEnd={breakdownCustomEnd}
            setBreakdownCustomEnd={setBreakdownCustomEnd}
            visibleDailyInterest={visibleDailyInterest}
            dailyInterestRange={dailyInterestRange}
            dailyInterestHorizon={dailyInterestHorizon}
            setDailyInterestHorizon={setDailyInterestHorizon}
            dailyInterestCustomStart={dailyInterestCustomStart}
            setDailyInterestCustomStart={setDailyInterestCustomStart}
            dailyInterestCustomEnd={dailyInterestCustomEnd}
            setDailyInterestCustomEnd={setDailyInterestCustomEnd}
            longTermCurrentBalance={longTermCurrentBalance}
            longTermProjection={longTermProjection}
            verifiedBalanceInput={verifiedBalanceInput}
            setVerifiedBalanceInput={setVerifiedBalanceInput}
            verifiedAtInput={verifiedAtInput}
            setVerifiedAtInput={setVerifiedAtInput}
            verifiedEarnedInput={verifiedEarnedInput}
            setVerifiedEarnedInput={setVerifiedEarnedInput}
            saveVerifiedBalance={saveVerifiedBalance}
            changeYieldRate={changeYieldRate}
            deleteInvestment={deleteInvestment}
            onOpenImport={() => setIsImportOpen(true)}
            navigateTo={navigateTo}
            now={now}
          />
        )}

        {activeSection === 'investment-detail' && !selectedInvestment && <section className="panel missing-investment section-view">
          <strong>No encontramos esta cuenta</strong>
          <p>Puede que ya no exista en este navegador. Tus demás datos siguen guardados.</p>
          <button type="button" className="button button-primary" onClick={() => navigateTo('investments')}>Volver a inversiones <span>→</span></button>
        </section>}

        {activeSection === 'new-investment' && (
          <NewInvestmentView
            investmentForm={investmentForm}
            setInvestmentForm={setInvestmentForm}
            addInvestment={addInvestment}
          />
        )}

        {activeSection === 'movements' && (
          <MovementsView
            movementForm={movementForm}
            setMovementForm={setMovementForm}
            addMovement={addMovement}
            deleteMovement={deleteMovement}
            movements={movements}
            investments={investments}
            currentInvestments={currentInvestments}
            filteredMovements={filteredMovements}
            historyFilter={historyFilter}
            setHistoryFilter={setHistoryFilter}
            incomeActivities={incomeActivities}
          />
        )}

        <footer className="page-footer"><span>Rastreo Patrimonial</span><span>Datos guardados en este dispositivo · COP</span></footer>
      </main>
      <FinancialImportDialog
        open={isImportOpen}
        existingMovements={movements}
        investments={currentInvestments}
        incomeActivities={incomeActivities}
        onClose={() => setIsImportOpen(false)}
        onImport={importTransactions}
      />
    </div>
  )
}

export default App
