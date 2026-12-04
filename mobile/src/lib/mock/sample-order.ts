export function sampleApparelOrder(customerId: string, now = new Date()) {
  const date = (offset: number) => {
    const day = new Date(now);
    day.setDate(day.getDate() + offset);
    const month = String(day.getMonth() + 1).padStart(2, '0');
    return `${day.getFullYear()}-${month}-${String(day.getDate()).padStart(2, '0')}`;
  };
  return {
    ref: `DEMO-APPAREL-${now.getTime().toString(36).toUpperCase()}`,
    customerId, orderValueTaka: '120000', costTaka: '65000', paymentDays: '30',
    startDate: date(0), costDate: date(1), deliveryDate: date(14),
  };
}
