package edu.fpt.sep490_g22.ppswbs_backend.common;

import org.junit.jupiter.api.Test;
import org.springframework.aop.aspectj.annotation.AspectJProxyFactory;

import java.time.Duration;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class SchedulerLockAspectTest {

    static class Sweep {
        final AtomicInteger runs = new AtomicInteger();

        @SchedulerLocked(value = "test.sweep", maxHoldSeconds = 30)
        public void run() {
            runs.incrementAndGet();
        }

        public int count() {
            return runs.get();
        }

        @SchedulerLocked("test.failing")
        public void fail() {
            throw new IllegalStateException("boom");
        }
    }

    private Sweep proxy(SchedulerLockService locks, Sweep target) {
        AspectJProxyFactory factory = new AspectJProxyFactory(target);
        factory.addAspect(new SchedulerLockAspect(locks));
        return factory.getProxy();
    }

    @Test
    void runsAndReleasesWhenTheLockIsFree() {
        SchedulerLockService locks = mock(SchedulerLockService.class);
        when(locks.tryAcquire("test.sweep", Duration.ofSeconds(30))).thenReturn(true);
        Sweep target = new Sweep();

        proxy(locks, target).run();

        assertThat(target.runs.get()).isEqualTo(1);
        verify(locks).release("test.sweep");
    }

    @Test
    void skipsTheRunWhenAnotherInstanceHoldsTheLock() {
        SchedulerLockService locks = mock(SchedulerLockService.class);
        when(locks.tryAcquire("test.sweep", Duration.ofSeconds(30))).thenReturn(false);
        Sweep target = new Sweep();

        proxy(locks, target).run();

        assertThat(target.runs.get()).isZero();
        verify(locks, never()).release("test.sweep");
    }

    @Test
    void releasesTheLockWhenTheSweepFails() {
        SchedulerLockService locks = mock(SchedulerLockService.class);
        when(locks.tryAcquire("test.failing", Duration.ofSeconds(600))).thenReturn(true);

        assertThatThrownBy(() -> proxy(locks, new Sweep()).fail()).isInstanceOf(IllegalStateException.class);

        verify(locks).release("test.failing");
    }

    /** A class with no interface, as the schedulers are, is proxied by Spring and still locked. */
    @Test
    void locksASpringBeanThroughItsProxy() {
        SchedulerLockService locks = mock(SchedulerLockService.class);
        when(locks.tryAcquire("test.sweep", Duration.ofSeconds(30))).thenReturn(false);
        try (var context = new org.springframework.context.annotation.AnnotationConfigApplicationContext()) {
            context.registerBean(SchedulerLockService.class, () -> locks);
            context.registerBean(Sweep.class);
            context.register(SchedulerLockAspect.class, AopConfig.class);
            context.refresh();
            Sweep bean = context.getBean(Sweep.class);

            bean.run();

            assertThat(bean.count()).isZero();
            verify(locks).tryAcquire("test.sweep", Duration.ofSeconds(30));
        }
    }

    @org.springframework.context.annotation.Configuration
    @org.springframework.context.annotation.EnableAspectJAutoProxy(proxyTargetClass = true)
    static class AopConfig {
    }
}
