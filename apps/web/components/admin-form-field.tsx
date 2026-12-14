import type { FoodProduct } from "@macro-tracker/db";

import styles from "./admin-pace.module.css";

type AdminFormFieldProps = {
  label: string;
  name: string;
  defaultValue?: string | number;
  type?: string;
  step?: string;
  required?: boolean;
};

export function AdminFormField({
  label,
  name,
  defaultValue,
  type = "text",
  step,
  required = false,
}: AdminFormFieldProps) {
  return (
    <label className="block">
      <span className={styles.fieldLabel}>{label}</span>
      <input
        type={type}
        name={name}
        defaultValue={defaultValue}
        step={step}
        required={required}
        className={styles.control}
      />
    </label>
  );
}

export function AdminBarcodeFields({ product }: { product?: FoodProduct }) {
  return (
    <>
      <AdminFormField
        label="Barcode"
        name="barcode"
        defaultValue={product?.barcode ?? ""}
        required
      />
      <AdminFormField label="Name" name="name" defaultValue={product?.name} required />
      <AdminFormField label="Brand" name="brands" defaultValue={product?.brand} />
      <AdminFormField
        label="Serving size (g)"
        name="servingSizeG"
        defaultValue={product?.servingWeightG ?? ""}
        type="number"
        step="0.1"
      />
      <h3>Nutrition per 100 g</h3>
      <AdminFormField
        label="Protein (g)"
        name="proteinG"
        defaultValue={product?.proteinPer100}
        type="number"
        step="0.1"
        required
      />
      <AdminFormField
        label="Carbs (g)"
        name="carbsG"
        defaultValue={product?.carbsPer100}
        type="number"
        step="0.1"
        required
      />
      <AdminFormField
        label="Fat (g)"
        name="fatG"
        defaultValue={product?.fatPer100}
        type="number"
        step="0.1"
        required
      />
      <AdminFormField
        label="Calories"
        name="caloriesKcal"
        defaultValue={product?.caloriesPer100}
        type="number"
        step="1"
        required
      />
    </>
  );
}
