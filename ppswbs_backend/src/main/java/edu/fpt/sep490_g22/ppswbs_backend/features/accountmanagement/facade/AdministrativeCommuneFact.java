package edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade;

/** A province's commune in the administrative directory, as other features may read it. */
public record AdministrativeCommuneFact(String directoryVersion, String provinceCode, String code, String name,
                                        CommuneType type) { }
