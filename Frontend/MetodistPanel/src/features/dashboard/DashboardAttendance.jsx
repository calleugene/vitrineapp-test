import React, {useCallback, useEffect, useRef, useState} from 'react';
import {FileText} from '@gravity-ui/icons';
import {Button, Card, SegmentedRadioGroup} from '@gravity-ui/uikit';
import {dashboardApi} from '../../api';
import './dashboard-attendance.css';
import {
  ATTENDANCE_PERIODS,
  DEFAULT_ATTENDANCE_PERIOD,
  getAttendanceEmptyMessage,
  getAttendanceZeroMessage,
  isAttendancePeriod,
  normalizeDashboardAttendance,
} from './dashboard-attendance';

function AttendanceState({icon: Icon = FileText, message, actionLabel, onAction, muted = false}) {
  return (
    <div className="widget-state" role={muted ? undefined : 'status'}>
      <span className={`widget-state-icon ${muted ? '' : 'has-neutral-indicator'}`.trim()}>
        <Icon />
      </span>
      <p>{message}</p>
      {onAction ? <Button view="flat-secondary" onClick={onAction}>{actionLabel}</Button> : null}
    </div>
  );
}

export function DashboardAttendance({AttendanceChart}) {
  const [period, setPeriod] = useState(DEFAULT_ATTENDANCE_PERIOD);
  const [state, setState] = useState({status: 'loading', period: DEFAULT_ATTENDANCE_PERIOD, data: null});
  const requestRef = useRef(0);

  const load = useCallback(async (nextPeriod) => {
    const requestId = ++requestRef.current;
    setState({status: 'loading', period: nextPeriod, data: null});

    try {
      const response = await dashboardApi.attendance(nextPeriod);
      if (requestRef.current !== requestId) return;
      const normalized = normalizeDashboardAttendance(response);
      if (normalized.status === 'invalid') {
        setState({status: 'error', period: nextPeriod, data: null});
        return;
      }
      setState({status: 'success', period: nextPeriod, data: normalized});
    } catch {
      if (requestRef.current !== requestId) return;
      setState({status: 'error', period: nextPeriod, data: null});
    }
  }, []);

  useEffect(() => {
    void load(DEFAULT_ATTENDANCE_PERIOD);
    return () => {
      requestRef.current += 1;
    };
  }, [load]);

  const onPeriodUpdate = (value) => {
    if (!isAttendancePeriod(value) || value === period) return;
    setPeriod(value);
    void load(value);
  };

  const current = state.period === period ? state : {status: 'loading', data: null};
  const data = current.data;

  return (
    <Card className="panel panel-large dashboard-attendance-panel" view="filled">
      <div className="panel-header dashboard-attendance-header">
        <div className="dashboard-attendance-heading">
          <h3>Статистика посещаемости</h3>
          {data?.range?.label ? <span className="dashboard-attendance-range">Период: {data.range.label}</span> : null}
        </div>
        <SegmentedRadioGroup
          size="m"
          className="dashboard-attendance-periods"
          aria-label="Период посещаемости"
          value={period}
          options={ATTENDANCE_PERIODS}
          onUpdate={onPeriodUpdate}
        />
      </div>

      {current.status === 'loading' ? (
        <div className="widget-skeleton dashboard-attendance-skeleton" role="status" aria-label="Загружаем посещаемость">
          <i /><i /><i />
        </div>
      ) : null}

      {current.status === 'error' ? (
        <AttendanceState
          message="Не удалось загрузить посещаемость."
          actionLabel="Повторить"
          onAction={() => void load(period)}
        />
      ) : null}

      {current.status === 'success' && data?.status === 'empty' ? (
        <AttendanceState
          muted
          message={getAttendanceEmptyMessage(period)}
        />
      ) : null}

      {current.status === 'success' && data.labels.length > 0 ? (
        <>
          <p className="chart-note dashboard-attendance-note">Уникальные браузеры {period === 'year' ? 'по месяцам' : 'по дням'}</p>
          {data.status === 'zero' && <p role="status">{getAttendanceZeroMessage(period)}</p>}
          <div className="chart dashboard-attendance-chart">
            <AttendanceChart labels={data.labels} values={data.values} tooltipLabel="Уникальные браузеры" />
          </div>
        </>
      ) : null}
    </Card>
  );
}
