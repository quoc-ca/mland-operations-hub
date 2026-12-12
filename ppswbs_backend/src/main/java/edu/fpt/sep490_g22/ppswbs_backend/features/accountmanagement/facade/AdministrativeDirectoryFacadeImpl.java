package edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.facade;

import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.dao.AdministrativeCommuneRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.dao.AdministrativeProvinceRepository;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.entity.AdministrativeCommune;
import edu.fpt.sep490_g22.ppswbs_backend.features.accountmanagement.service.AdministrativeDivisionService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class AdministrativeDirectoryFacadeImpl implements AdministrativeDirectoryFacade {
    private final AdministrativeDivisionService divisions;
    private final AdministrativeProvinceRepository provinces;
    private final AdministrativeCommuneRepository communes;

    @Override
    @Transactional(readOnly = true)
    public String activeDirectoryVersion() {
        return divisions.getActiveDirectoryVersion();
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<String> provinceName(String provinceCode) {
        if (isBlank(provinceCode)) return Optional.empty();
        return provinces.findByDirectoryVersionAndCode(activeDirectoryVersion(), provinceCode.trim())
            .map(province -> province.getName());
    }

    @Override
    @Transactional(readOnly = true)
    public List<AdministrativeCommuneFact> listCommunes(String provinceCode) {
        if (isBlank(provinceCode)) return List.of();
        return communes.findAllByDirectoryVersionAndProvinceCodeOrderByNameAsc(activeDirectoryVersion(), provinceCode.trim())
            .stream().map(AdministrativeDirectoryFacadeImpl::fact).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<AdministrativeCommuneFact> findCommune(String communeCode) {
        if (isBlank(communeCode)) return Optional.empty();
        return communes.findByDirectoryVersionAndCode(activeDirectoryVersion(), communeCode.trim())
            .map(AdministrativeDirectoryFacadeImpl::fact);
    }

    private static AdministrativeCommuneFact fact(AdministrativeCommune commune) {
        return new AdministrativeCommuneFact(commune.getDirectoryVersion(), commune.getProvinceCode(), commune.getCode(),
            commune.getName(), commune.getType());
    }

    private static boolean isBlank(String value) { return value == null || value.isBlank(); }
}
