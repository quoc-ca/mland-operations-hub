package edu.fpt.sep490_g22.ppswbs_backend.common;

import lombok.RequiredArgsConstructor;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.reflect.MethodSignature;
import org.aspectj.lang.annotation.Aspect;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.time.Duration;

/** Applies {@link SchedulerLocked}. Outermost, so the lock is committed before a transaction of the sweep starts. */
@Aspect
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
@RequiredArgsConstructor
public class SchedulerLockAspect {

    private final SchedulerLockService locks;

    @Around("@annotation(edu.fpt.sep490_g22.ppswbs_backend.common.SchedulerLocked)")
    public Object runLocked(ProceedingJoinPoint call) throws Throwable {
        SchedulerLocked locked = ((MethodSignature) call.getSignature()).getMethod().getAnnotation(SchedulerLocked.class);
        if (!locks.tryAcquire(locked.value(), Duration.ofSeconds(locked.maxHoldSeconds()))) {
            return null;
        }
        try {
            return call.proceed();
        } finally {
            locks.release(locked.value());
        }
    }
}
