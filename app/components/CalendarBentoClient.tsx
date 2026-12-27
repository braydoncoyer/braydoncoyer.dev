"use client";

import React, { useEffect, useState } from "react";
import { BentoCard } from "./BentoCard";

const dayNames = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

// Deterministic stand-in for Math.random() so the server-rendered HTML and the
// client render agree on which days are highlighted (avoids hydration mismatches).
function isHighlighted(year: number, month: number, day: number) {
  let h = (year * 372 + month * 31 + day) * 2654435761;
  h = (h ^ (h >>> 15)) >>> 0;
  return (h % 100) / 100 < 0.3;
}

const CalendarDay: React.FC<{
  day: number | string;
  isHeader?: boolean;
  highlighted?: boolean;
}> = ({ day, isHeader, highlighted }) => {
  const randomBgWhite =
    !isHeader && highlighted
      ? "bg-white/75 text-text-secondary hover:bg-white"
      : "text-text-tertiary";

  return (
    <div
      className={`col-span-1 row-span-1 flex h-8 w-8 items-center justify-center ${
        isHeader ? "" : "rounded"
      } ${randomBgWhite}`}
    >
      <span className={`font-medium ${isHeader ? "text-xs" : "text-sm"}`}>
        {day}
      </span>
    </div>
  );
};

interface CalendarBentoClientProps {
  // Year/month (0-indexed) from the server render. Used for the initial render
  // so hydration matches, then replaced with the visitor's actual date on mount.
  initialYear: number;
  initialMonth: number;
}

export function CalendarBentoClient({
  initialYear,
  initialMonth,
}: CalendarBentoClientProps) {
  const [{ year, month }, setYearMonth] = useState({
    year: initialYear,
    month: initialMonth,
  });

  useEffect(() => {
    const now = new Date();
    setYearMonth({ year: now.getFullYear(), month: now.getMonth() });
  }, []);

  const currentDate = new Date(year, month, 1);
  const currentMonth = currentDate.toLocaleString("en-US", { month: "long" });
  const currentYear = currentDate.getFullYear();
  const firstDayOfMonth = new Date(currentYear, currentDate.getMonth(), 1);
  const firstDayOfWeek = firstDayOfMonth.getDay();
  const daysInMonth = new Date(
    currentYear,
    currentDate.getMonth() + 1,
    0,
  ).getDate();

  const bookingLink = `https://cal.com/braydon-coyer-8ayx8q/30min?month=${currentYear}-${(
    currentDate.getMonth() + 1
  )
    .toString()
    .padStart(2, "0")}`;

  const renderCalendarDays = () => {
    let days: React.ReactNode[] = [
      ...dayNames.map((day, i) => (
        <CalendarDay key={`header-${day}`} day={day} isHeader />
      )),
      ...Array.from({ length: firstDayOfWeek }, (_, i) => (
        <div
          key={`empty-start-${i}`}
          className="col-span-1 row-span-1 h-8 w-8"
        />
      )),
      ...Array(daysInMonth)
        .fill(null)
        .map((_, i) => (
          <CalendarDay
            key={`date-${i + 1}`}
            day={i + 1}
            highlighted={isHighlighted(year, month, i + 1)}
          />
        )),
    ];

    return days;
  };

  return (
    <BentoCard height="h-[220px]" linkTo={bookingLink}>
      <div className="group grid h-full grid-cols-12 gap-5">
        <div className="col-span-5 text-balance md:col-span-5">
          <h2 className="mb-4 text-base font-medium">Book a call with me</h2>
          <p className="mb-2 text-text-secondary">
            I&apos;d love to chat even if there&apos;s no agenda!
          </p>
        </div>
        <div className="absolute left-[43%] top-7 transition-all duration-500 ease-out md:-right-14 md:left-auto md:group-hover:-right-12 md:group-hover:top-5">
          <div>
            <div className="h-[278px] w-[550px] rounded-[20px] border border-border-primary p-2 transition-colors duration-100 group-hover:border-indigo-400">
              <div
                className="h-full rounded-xl border-2 border-[#A5AEB81F]/10 bg-[#EDEEF0] p-3"
                style={{ boxShadow: "0px 2px 1.5px 0px #A5AEB852 inset" }}
              >
                <div className="flex items-center space-x-2">
                  <p className="text-sm text-gray-500">
                    <span className="font-medium">
                      {currentMonth}, {currentYear}
                    </span>
                  </p>
                  <span className="h-1 w-1 rounded-full bg-text-tertiary">
                    &nbsp;
                  </span>
                  <p className="text-xs text-text-tertiary">30 min call</p>
                </div>
                <div className="mt-4 grid grid-cols-7 grid-rows-5 gap-2 px-4">
                  {renderCalendarDays()}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </BentoCard>
  );
}
