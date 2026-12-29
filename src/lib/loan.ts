export function loanSchedule(principal: number, annualPercent: number, months: number) {
  if (!Number.isInteger(months) || months < 1 || months > 600 || principal <= 0 ||
    !Number.isFinite(principal) || !Number.isFinite(annualPercent) || annualPercent < 0) return [];
  const rate = annualPercent / 1200;
  const payment = rate ? principal * rate / -Math.expm1(-months * Math.log1p(rate)) : principal / months;
  let balance = Math.round(principal * 100);
  return Array.from({length:months}, (_, i) => {
    const interest = Math.round(balance * rate);
    const paid = i === months - 1 ? balance : Math.min(balance, Math.round(payment * 100) - interest);
    balance -= paid;
    return {principal:paid/100,interest:interest/100,payment:(paid+interest)/100,balance:balance/100};
  });
}
