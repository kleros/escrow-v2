import React from "react";
import Header from "pages/NewTransaction/Header";
import { Datepicker } from "@kleros/ui-components-library";
import { DateValue, getLocalTimeZone, now, parseAbsoluteToLocal } from "@internationalized/date";
import NavigationButtons from "../../NavigationButtons";
import { useNewTransactionContext } from "context/NewTransactionContext";

const Deadline: React.FC = () => {
  const { deadline, setDeadline } = useNewTransactionContext();

  const handleDateChange = (value: DateValue | null) => {
    if (!value) {
      setDeadline("");
      return;
    }

    // Avoid going through value.toString(). While a year is being typed the date is briefly in year 2, 20 or 202, and in
    // time zones such as Lisbon or Paris the text for a date that old cannot be parsed back.
    // The time zone is for a date picked in the calendar after the field was cleared, which comes without one.
    const formattedDeadline = value.toDate(getLocalTimeZone()).toISOString();
    setDeadline(formattedDeadline);
  };

  return (
    <div className="flex flex-col items-center">
      <Header text="Delivery Deadline" />
      <Datepicker
        time
        defaultValue={deadline ? parseAbsoluteToLocal(deadline) : undefined}
        minValue={now(getLocalTimeZone())}
        onChange={handleDateChange}
      />
      <NavigationButtons prevRoute="/new-transaction/payment" nextRoute="/new-transaction/notifications" />
    </div>
  );
};

export default Deadline;
