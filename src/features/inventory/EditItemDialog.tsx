import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Modal } from '@/components/ui/Modal'
import { Field, Input, Select } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { supabase } from '@/lib/supabase'
import type { InventoryCategory, InventoryItem } from '@/types'

const schema = z.object({
  name: z.string().min(1, 'Required'),
  category_id: z.string().uuid().or(z.literal('')).optional(),
  unit: z.string().min(1, 'Required'),
  minimum_threshold: z.number().min(0),
})

type FormValues = z.infer<typeof schema>

interface Props {
  open: boolean
  onClose: () => void
  onSaved: () => void
  categories: InventoryCategory[]
  item: InventoryItem | null
}

export function EditItemDialog({ open, onClose, onSaved, categories, item }: Props) {
  const [submitError, setSubmitError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      category_id: '',
      unit: 'kg',
      minimum_threshold: 0,
    },
  })

  useEffect(() => {
    if (open && item) {
      reset({
        name: item.name,
        category_id: item.category_id ?? '',
        unit: item.unit,
        minimum_threshold: Number(item.minimum_threshold),
      })
      setSubmitError(null)
    }
  }, [open, item, reset])

  if (!item) return null

  async function onSubmit(values: FormValues) {
    if (!item) return
    setSubmitError(null)
    const { error } = await supabase
      .from('inventory_items')
      .update({
        name: values.name,
        category_id: values.category_id || null,
        unit: values.unit,
        minimum_threshold: values.minimum_threshold,
      })
      .eq('id', item.id)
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
      title={`Edit ${item.name}`}
      description={`Current stock: ${item.current_stock} ${item.unit}. Stock balances are unaffected by edits here.`}
      footer={
        <>
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="edit-item-form" disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : 'Save changes'}
          </Button>
        </>
      }
    >
      <form id="edit-item-form" onSubmit={handleSubmit(onSubmit)} className="space-y-3">
        <Field label="Name" error={errors.name?.message}>
          <Input autoFocus {...register('name')} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Unit" error={errors.unit?.message} hint="kg, pcs, liters…">
            <Input {...register('unit')} />
          </Field>
          <Field label="Min threshold" error={errors.minimum_threshold?.message}>
            <Input
              type="number"
              step="0.1"
              {...register('minimum_threshold', { valueAsNumber: true })}
            />
          </Field>
        </div>
        <Field label="Category">
          <Select {...register('category_id')}>
            <option value="">— uncategorized —</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        {submitError && (
          <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {submitError}
          </div>
        )}
      </form>
    </Modal>
  )
}
