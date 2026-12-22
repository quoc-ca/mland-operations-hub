package edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.service;

import edu.fpt.sep490_g22.ppswbs_backend.features.readyringsales.facade.RetailDeliveryZoneLookupPort;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.Optional;

@Component
@RequiredArgsConstructor
public class RetailDeliveryZoneLookupAdapter implements RetailDeliveryZoneLookupPort {

    private final RetailDeliveryZoneService zoneService;
    private final RetailDeliveryPolicy deliveryPolicy;

    @Override
    public Optional<Long> findFirstInnerCityLocationId(String provinceCode, String communeCode) {
        return zoneService.findFirstInnerCityLocationId(provinceCode, communeCode);
    }

    @Override
    public long shopDeliveryFeeVnd() {
        return deliveryPolicy.shopDeliveryFee().longValueExact();
    }
}
