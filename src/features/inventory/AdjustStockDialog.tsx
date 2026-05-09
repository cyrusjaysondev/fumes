import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Modal } from '@/components/ui/Modal'
import { Field, Input, Select } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { supabase } from '@/lib/supabase'
import type { InventoryItem, MovementType } from '@/types'

const schema = z.object({
  movement_type: z.enum(['adjustment', 'waste', 'expired']),
  direction: z.enum(['add', 'subtract']),
  quantity: z.number().positive(),
  notes: z.string().min(1, 'A reason is required'),
})

type FormValues = z.infer<typeof schema>

interface Props {
  open: boolean
  onClose: () => void
  onSaved: () => void
  item: InventoryItem
}

export function AdjustStockDialog({ open, onClose, onSaved, item }: Props) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      movement_type: 'adjustment',
      direction: 'subtract',
      quantity: 0,
      notes: '',
    },
  })

  useEffect(() => {
    if (open) {
      reset({
        movement_type: 'adjustment',
        direction: 'subtract',
        quantity: 0,
        notes: '',
      })
    }
  }, [open, reset])

  const dir = watch('direction')
  const qty = watch('quantity')
  const type = watch('movement_type')

  // waste/expired are always subtracting
  const effectiveDir =
    type === 'waste' || type === 'expired' ? 'subtract' : dir
  const signed = (Number(qty) || 0) * (effectiveDir === 'subtract' ? -1 : 1)

  async function onSubmit(values: FormValues) {
    setSubmitError(null)
    const sign = values.movement_type === 'adjustment'
      ? values.direction === 'subtract' ? -1 : 1
      : -1
    const newBalance = Number(item.current_stock) + sign * values.quantity
    if (newBalance < 0) {
      setSubmitError(
        `Resulting balance would be ${newBalance}; not allowed.`,
      )
      return
    }
    const { error } = await supabase.from('stock_movements').insert({
      item_id: item.id,
      movement_type: values.movement_type as MovementType,
      quantity: sign * values.quantity,
      reference_type: 'adjustment',
      notes: values.notes,
    })
    if (error) {
      setSubmitError(error.message)
      return
    }
    onSaved()
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Adjust ${item.name}`}
      description={`Current balance: ${item.current_stock} ${item.unit}`}
      footer={
        <>
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="adj-form" disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : 'Save adjustment'}
          </Button>
        </>
      }
    >
      <form id="adj-form" onSubmit={handleSubmit(onSubmit)} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Type" error={errors.movement_type?.message}>
            <Select {...register('movement_type')}>
              <option value="adjustment">Correction</option>
              <option value="waste">Waste</option>
              <option value="expired">Expired</option>
            </Select>
          </Field>
          {type === 'adjustment' && (
            <Field label="Direction">
              <Select {...register('direction')}>
                <option value="subtract">Subtract</option>
                <option value="add">Add</option>
              </Select>
            </Field>
          )}
        </div>
        <Field label={`Quantity (${item.unit})`} error={errors.quantity?.message}>
          <Input
            type="number"
            step="0.1"
            autoFocus
            {...register('quantity', { valueAsNumber: true })}
          />
        </Field>
        <Field label="Reason" error={errors.notes?.message}>
          <Input placeholder="Spoilage in storage…" {...register('notes')} />
        </Field>
        <div className="rounded-lg bg-slate-50 px-3 py-2 text-sm">
          <p className="text-slate-500">Resulting balance</p>
          <p className="font-semibold text-slate-900">
            {Number(item.current_stock) + signed} {item.unit}{' '}
            <span className={signed >= 0 ? 'text-emerald-700' : 'text-red-700'}>
              ({signed >= 0 ? '+' : ''}
              {signed} {item.unit})
            </span>
          </p>
        </div>
        {submitError && (
          <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {submitError}
          </div>
        )}
      </form>
    </Modal>
  )
}
