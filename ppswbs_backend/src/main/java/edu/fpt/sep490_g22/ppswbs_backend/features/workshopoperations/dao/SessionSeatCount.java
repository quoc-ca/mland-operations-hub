package edu.fpt.sep490_g22.ppswbs_backend.features.workshopoperations.dao;

/** One row of a seat count grouped by session. */
public interface SessionSeatCount {

    Long getSessionId();

    Long getSeats();
}
