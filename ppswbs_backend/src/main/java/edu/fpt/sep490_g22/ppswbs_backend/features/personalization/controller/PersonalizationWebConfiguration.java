package edu.fpt.sep490_g22.ppswbs_backend.features.personalization.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.converter.HttpMessageConverter;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.util.List;

/**
 * Puts the strict personalization reader first in Spring MVC's converter list. Not a bean on purpose (a
 * {@code MappingJackson2HttpMessageConverter} bean would replace Boot's own converter for every feature).
 */
@Configuration(proxyBeanMethods = false)
class PersonalizationWebConfiguration implements WebMvcConfigurer {

    private final ObjectMapper objectMapper;

    PersonalizationWebConfiguration(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    @Override
    public void extendMessageConverters(List<HttpMessageConverter<?>> converters) {
        converters.add(0, new PersonalizationStrictJsonConverter(objectMapper));
    }
}
