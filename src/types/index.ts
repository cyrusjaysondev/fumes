// Convenience aliases over the generated Database types.
// Run `npm run gen:types` to regenerate database.ts from the live schema.
import type { Database } from './database'

export type { Database, Json } from './database'

type T = Database['public']['Tables']
type V = Database['public']['Views']
type E = Database['public']['Enums']

// Row aliases
export type Profile = T['profiles']['Row']
export type SchoolYear = T['school_years']['Row']
export type GradeLevel = T['grade_levels']['Row']
export type Section = T['sections']['Row']
export type Student = T['students']['Row']
export type HealthRecord = T['health_records']['Row']
export type FeedingCycle = T['feeding_cycles']['Row']
export type FeedingSession = T['feeding_sessions']['Row']
export type AttendanceRecord = T['attendance_records']['Row']
export type InventoryCategory = T['inventory_categories']['Row']
export type InventoryItem = T['inventory_items']['Row']
export type StockDelivery = T['stock_deliveries']['Row']
export type StockDeliveryItem = T['stock_delivery_items']['Row']
export type StockMovement = T['stock_movements']['Row']
export type SessionConsumption = T['session_consumption']['Row']
export type Notification = T['notifications']['Row']
export type ActivityLog = T['activity_logs']['Row']

// View aliases
export type StudentLatestHealth = V['v_student_latest_health']['Row']
export type SessionAttendanceSummary = V['v_session_attendance_summary']['Row']
export type InventoryStatus = V['v_inventory_status']['Row']
export type CycleNutritionProgress = V['v_cycle_nutrition_progress']['Row']
export type StudentWithSection = V['v_student_with_section']['Row']
export type StudentEligibility = V['v_student_eligibility']['Row']
export type ExpiringStock = V['v_expiring_stock']['Row']
export type ItemLedgerRow = V['v_item_ledger']['Row']

// Enum aliases
export type UserRole = E['user_role']
export type Sex = E['sex_t']
export type StudentStatus = E['student_status']
export type NutritionalStatus = E['nutritional_status']
export type AssessmentPhase = E['assessment_phase']
export type MealType = E['meal_type']
export type CycleStatus = E['cycle_status']
export type AttendanceSource = E['attendance_source']
export type MovementType = E['movement_type']
export type NotificationSeverity = E['notification_severity']
