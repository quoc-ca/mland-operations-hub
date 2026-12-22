package edu.fpt.sep490_g22.ppswbs_backend.common;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Marks a {@code @Scheduled} method that must run on one instance at a time. The lock is taken before any transaction
 * the method opens and released when it returns; a run that finds the lock held is skipped.
 */
@Documented
@Retention(RetentionPolicy.RUNTIME)
@Target(ElementType.METHOD)
public @interface SchedulerLocked {

    /** The lock name, one per sweep. */
    String value();

    /** The longest a run may hold the lock; the lock lapses on its own after this. */
    long maxHoldSeconds() default 600;
}
