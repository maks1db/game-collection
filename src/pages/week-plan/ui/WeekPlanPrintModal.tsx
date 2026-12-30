import { useState } from 'react'
import { Printer } from 'lucide-react'

import { formatGameCount } from '@/shared/lib/format'
import { Button } from '@/shared/ui/Button'
import { Modal } from '@/shared/ui/Modal'

import { buildWeekPlanPrintUrl, WEEK_DAYS, type WeekDayId, type WeekPlan } from '../model/weekPlan'

interface WeekPlanPrintModalProps {
  plan: WeekPlan
  onClose: () => void
}

export function WeekPlanPrintModal({ plan, onClose }: WeekPlanPrintModalProps) {
  const [selectedDays, setSelectedDays] = useState<WeekDayId[]>(WEEK_DAYS.map((day) => day.id))

  function toggleDay(dayId: WeekDayId) {
    setSelectedDays((current) =>
      current.includes(dayId) ? current.filter((id) => id !== dayId) : [...current, dayId],
    )
  }

  function printPlan() {
    window.open(buildWeekPlanPrintUrl(plan, selectedDays), '_blank', 'noopener,noreferrer')
    onClose()
  }

  return (
    <Modal
      title="Печать плана"
      description="Выберите один день, несколько дней или всю неделю."
      onClose={onClose}
    >
      <div className="modal__body week-plan-print-dialog">
        <fieldset className="week-plan-print-dialog__days">
          <legend>Дни для печати</legend>
          {WEEK_DAYS.map((day) => (
            <label key={day.id}>
              <input
                type="checkbox"
                checked={selectedDays.includes(day.id)}
                onChange={() => toggleDay(day.id)}
              />
              <span>{day.label}</span>
              <small>({formatGameCount(plan[day.id].length)})</small>
            </label>
          ))}
        </fieldset>
      </div>
      <div className="modal__footer">
        <Button
          variant="ghost"
          size="small"
          onClick={() => setSelectedDays(WEEK_DAYS.map((day) => day.id))}
        >
          Вся неделя
        </Button>
        <Button
          size="small"
          icon={<Printer size={15} />}
          disabled={selectedDays.length === 0}
          onClick={printPlan}
        >
          Печать
        </Button>
      </div>
    </Modal>
  )
}
