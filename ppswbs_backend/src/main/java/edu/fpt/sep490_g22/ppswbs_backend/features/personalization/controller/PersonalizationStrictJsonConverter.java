package edu.fpt.sep490_g22.ppswbs_backend.features.personalization.controller;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.cfg.CoercionAction;
import com.fasterxml.jackson.databind.cfg.CoercionInputShape;
import com.fasterxml.jackson.databind.type.LogicalType;
import org.springframework.http.MediaType;
import org.springframework.http.converter.json.MappingJackson2HttpMessageConverter;

import java.lang.reflect.ParameterizedType;
import java.lang.reflect.Type;

/**
 * Strict JSON reader for personalization request DTOs only (contract {@code additionalProperties: false}, WF-02
 * step 1): unknown fields and wrong JSON types (for example a number for the string {@code productId}) are 400.
 * Same approach as productmanagement's reader; other features keep the application-wide Jackson settings and this
 * converter never writes responses.
 */
class PersonalizationStrictJsonConverter extends MappingJackson2HttpMessageConverter {

    private static final String MODULE_PACKAGE = "edu.fpt.sep490_g22.ppswbs_backend.features.personalization";

    PersonalizationStrictJsonConverter(ObjectMapper applicationMapper) {
        super(strict(applicationMapper));
    }

    static ObjectMapper strict(ObjectMapper applicationMapper) {
        ObjectMapper mapper = applicationMapper.copy();
        mapper.enable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES);
        mapper.coercionConfigFor(LogicalType.Textual)
                .setCoercion(CoercionInputShape.Integer, CoercionAction.Fail)
                .setCoercion(CoercionInputShape.Float, CoercionAction.Fail)
                .setCoercion(CoercionInputShape.Boolean, CoercionAction.Fail);
        mapper.coercionConfigFor(LogicalType.Enum)
                .setCoercion(CoercionInputShape.Integer, CoercionAction.Fail);
        return mapper;
    }

    @Override
    public boolean canRead(Class<?> clazz, MediaType mediaType) {
        return belongsToModule(clazz) && super.canRead(clazz, mediaType);
    }

    @Override
    public boolean canRead(Type type, Class<?> contextClass, MediaType mediaType) {
        return belongsToModule(type) && super.canRead(type, contextClass, mediaType);
    }

    @Override
    public boolean canWrite(Class<?> clazz, MediaType mediaType) {
        return false;
    }

    @Override
    public boolean canWrite(Type type, Class<?> clazz, MediaType mediaType) {
        return false;
    }

    private static boolean belongsToModule(Type type) {
        if (type instanceof Class<?> clazz) {
            return clazz.getName().startsWith(MODULE_PACKAGE + ".");
        }
        if (type instanceof ParameterizedType parameterized) {
            return belongsToModule(parameterized.getRawType());
        }
        return false;
    }
}
